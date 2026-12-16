"""Replay the study from the repository root. Timing and Lean are separate."""

import platform
import re
import subprocess
import sys
from bisect import bisect_left

from study import LAB, MOJO, OUT, build, run

APPLE = sys.platform == "darwin" and platform.machine() == "arm64"
WORK = OUT / "replay"


def output(*cmd):
    return subprocess.check_output(cmd, text=True, timeout=15).strip()


def expect(actual, expected):
    if actual != expected:
        raise AssertionError((str(actual)[:300], str(expected)[:300]))


def demos():
    fib = WORK / "fib"
    build(LAB / "fib.mojo", fib)
    for n, y in ((1, 1), (3, 2), (10, 55), (11, 89), (20, 6765)):
        expect(output(fib, str(n)), f"fib({n}) = {y}.0")

    square = WORK / "inspect"
    build(LAB / "inspect.mojo", square)
    expect(output(square, "4"), "frozen: 16.0 specialized: 16.0")
    for fmt in ("nodes", "asm", "llvm", "control"):
        (WORK / f"square.{fmt}").write_text(output(square, fmt) + "\n")
    expect(
        (WORK / "square.nodes").read_text().splitlines(),
        ["roots [2]", "0 argument", "1 argument", "2 * 0 1"],
    )
    if "fmul double" not in (WORK / "square.llvm").read_text():
        raise AssertionError("Review the generated square")
    if APPLE:
        asm = (WORK / "square.asm").read_text()
        expect(re.findall(r"^\t([a-z]+)\b", asm, re.MULTILINE), ["fmul", "ret"])
        if "_Dynamic" not in (WORK / "square.control").read_text():
            raise AssertionError("Review frozen interpreter calls")

    custom = WORK / "custom"
    source = "def fib(x) if x<3 then 1 else fib(x-1)+fib(x-2);"
    build(LAB / "inspect.mojo", custom, "-D", f"PROGRAM={source}", "-D", "OUTLINE=true")
    expect(output(custom, "10"), "frozen: 55.0 specialized: 55.0")
    expect(output(custom, "11"), "frozen: 89.0 specialized: 89.0")
    for fmt in ("nodes", "asm", "llvm"):
        (WORK / f"fib.{fmt}").write_text(output(custom, fmt) + "\n")
    nodes = (WORK / "fib.nodes").read_text()
    expect(nodes.count("call body 13"), 2)
    if APPLE:
        ir = (WORK / "fib.llvm").read_text()
        expect(ir.count("fcmp olt double"), 1)
        expect(ir.count('call double @"engine::_body'), 3)
        if re.search(r"\b(?:load|store|alloca)\b|_Dynamic", ir):
            raise AssertionError("Review the outlined function")
    print("Fibonacci, square and user-defined inspection examples passed")


def rounding():
    for contract, prediction, changes in [
        ("off", "separate", 0),
        ("fast", "fused", 13898700),
    ]:
        if contract == "fast" and not APPLE:
            continue  # Permitting contraction does not require it.
        client = WORK / f"rounding-{contract}"
        build(LAB / "rounding.mojo", client, contract=contract)
        result = output(client, prediction)
        expect(result, f"inputs 13898702 changed branches {changes}")
        print(contract, result)
        if APPLE:
            text = output("otool", "-tv", client)
            client.with_suffix(".disasm").write_text(text + "\n")
            for prefix in ("frozen", "static"):
                for op in ("poly", "choice"):
                    if f"\tbl\t_{prefix}_{op}" not in text:
                        raise AssertionError(f"Review calls to {prefix}_{op}")
            for name in ("static_poly", "static_choice"):
                body = text.split(f"_{name}:\n", 1)[1].split("\n_", 1)[0]
                expect("fmadd" in body, contract == "fast")


def bodies(source, kind):
    # Compare exported functions by name. Discard only local block numbers.
    path = WORK / (source.stem + "." + kind)
    build(source, path, emit=kind)
    text = path.read_text()
    if kind == "asm":
        text = re.sub(r"LBB\d+_", "LBB_", text)
        pattern = r"^_(\w+):\n(.*?)\n\n"
    else:
        pattern = r"^define [^\n]*@(\w+)\([^\n]*\n(.*?)^}"
    return dict(re.findall(pattern, text, re.MULTILINE | re.DOTALL))


def loops():
    # Check every neighbor of every crossing of the three integer sequences.
    limit = 2**32 - 1

    def terms(k):
        a, b = 0, 1
        yield b
        while b < limit:
            a, b = b, a + k * b
            yield b

    tables = list(terms(1)), list(terms(2)), [2**i for i in range(33)]
    points = {0, limit}
    for table in tables:
        for n in table:
            points.update(t for t in (n - 1, n, n + 1) if 0 <= t <= limit)
    client = WORK / "recurrence"
    src = LAB / "loops/recurrence.mojo"
    build(src, client)
    rows = output(client, *map(str, sorted(points))).splitlines()[1:]
    actual = [list(map(int, row.split())) for row in rows]
    expected = [[t] + [s[bisect_left(s, t)] for s in tables] for t in sorted(points)]
    expect(actual, expected)
    different = sum(f != w for _, f, _, w in actual)
    expect((len(actual), different), (283, 277))
    print(f"{len(actual)} thresholds, {different} expose the broken update")
    if APPLE:
        for kind in ("asm", "llvm"):
            result = bodies(src, kind)
            for label in ("literal_fib", "staged_fib"):
                expect(result[label], result["handwritten_fib"])
            expect(result["staged_pell"], result["handwritten_pell"])
            if kind == "llvm":
                expect(result["wrong_fib"].count("phi i64"), 1)
                expect(result["staged_fib"].count("phi i64"), 2)


def algebra():
    inputs = [
        "-1",
        "0",
        "-0",
        "3",
        "-0.9999999999999998",
        "1e308",
        "inf",
        "-inf",
        "nan",
    ]
    for name in ("direct", "bridge"):
        target = WORK / name
        build(LAB / "algebra" / f"{name}.mojo", target)
        run(target, *inputs)
    if APPLE:
        direct = bodies(LAB / "algebra/direct.mojo", "asm")
        expect(direct["numeric"], direct["handwritten"])
        expect(direct["discard_tangent"], direct["numeric"])
        for kind in ("asm", "llvm"):
            bridge = bodies(LAB / "algebra/bridge.mojo", kind)
            expect(bridge["parsed_value"], bridge["numeric"])
            expect(bridge["parsed_slope"], bridge["tangent"])
            if kind == "asm":
                expect(bridge["parsed_value"], direct["numeric"])
                expect(bridge["parsed_slope"], direct["tangent"])


def main():
    WORK.mkdir(parents=True, exist_ok=True)
    run(*MOJO, "--version")
    demos()
    for opt in (0, 3):
        parser = WORK / f"parser{opt}"
        build(LAB / "frontend/test_parser.mojo", parser, opt=opt)
        run(parser)
    for script in (
        "frontend/decimal_check.py",
        "check.py",
        "straight/verify.py",
        "inline.py",
    ):
        run(sys.executable, "-u", LAB / script, timeout=600)
    rounding()
    loops()
    algebra()
    print("Replay passed. See build/specialization/ for generated files.")


if __name__ == "__main__":
    main()
