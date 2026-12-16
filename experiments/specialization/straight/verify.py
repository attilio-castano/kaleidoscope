"""Compare externally callable programs using the locked Mojo toolchain."""

import ctypes as c
import math
import platform
import random
import re
import struct
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
OUT = ROOT / "build/specialization/straight"
APPLE_ARM = sys.platform == "darwin" and platform.machine() == "arm64"
LIB = "dylib" if sys.platform == "darwin" else "so"
OP = c.c_ssize_t * 3  # (kind, a, b), one native integer per field
ARG, LIT, ADD, MUL = range(4)
SQUARE = (OP * 2)((ARG, 0, 0), (MUL, 0, 0))
POLY = (OP * 7)(
    *SQUARE, (LIT, 2, 0), (MUL, 2, 0), (ADD, 1, 3), (LIT, 1, 0), (ADD, 4, 5)
)
CASES = {
    "square": (SQUARE, lambda x: x * x),
    "poly": (POLY, lambda x: x * x + 2.0 * x + 1.0),
}
VARIANTS = (
    "hand",
    "dynamic",
    "dynamic_unroll",
    "ordinary",
    "unroll",
    "staged",
    "inline",
)
WITNESS = -1.0 - 5 * 2.0**-29


def build(name, kind, *options, contraction="off"):
    suffix = {"llvm": "ll", "shared-lib": LIB}[kind]
    target = OUT / f"{name}.{suffix}"
    subprocess.run(
        [
            "uv",
            "run",
            "--locked",
            "--offline",
            "mojo",
            "build",
            "-j",
            "2",
            "-O3",
            "--fp-mode",
            f"contract={contraction}",
            *options,
            "--emit",
            kind,
            HERE / "kernels.mojo",
            "-o",
            target,
        ],
        cwd=ROOT,
        check=True,
        timeout=120,
    )
    return target


def arguments():
    rng = random.Random(12345)
    yield from [
        0.0,
        -0.0,
        1.0,
        -1.0,
        3.0,
        -17.25,
        WITNESS,
        math.nextafter(-1, 0),
        math.ulp(0.0),
        -math.ulp(0.0),
        sys.float_info.min,
        sys.float_info.max,
        -sys.float_info.max,
        math.inf,
        -math.inf,
        math.nan,
    ]
    for _ in range(1024):
        yield struct.unpack(">d", rng.randbytes(8))[0]


def equal(a, b):
    return (math.isnan(a) and math.isnan(b)) or a.hex() == b.hex()


def exports(library, case):
    for variant in VARIANTS:
        fn = getattr(library, f"straight_{case}_{variant}")
        fn.restype = c.c_double
        tape_args = (CASES[case][0],) if variant.startswith("dynamic") else ()
        fn.argtypes = [c.c_double, c.POINTER(OP)] if tape_args else [c.c_double]
        yield variant, fn, tape_args


def check_values(library):
    xs = list(arguments())
    for case, (tape, reference) in CASES.items():
        for variant, fn, tail in exports(library, case):
            for x in xs:
                actual, expected = fn(x, *tail), reference(x)
                if not equal(actual, expected):
                    raise AssertionError(
                        (fn.__name__, x.hex(), actual.hex(), expected.hex())
                    )
            if tail:
                # The same binary must also execute a *different* runtime tape.
                changed = type(tape).from_buffer_copy(tape)
                changed[-1] = OP(LIT, -11, 0)
                if fn(3.0, changed) != -11.0:
                    raise AssertionError(f"{fn.__name__} ignored its tape")
    print(f"Passed {len(xs)} inputs per export and all four tape substitutions.")


def llvm_bodies(path):
    pattern = r"^define [^\n]*@straight_(\w+)\(.*?\n(.*?)^}"
    return dict(re.findall(pattern, path.read_text(), re.MULTILINE | re.DOTALL))


def apple_bodies(path):
    # Disassemble the exact binary used for the runtime comparisons.
    text = subprocess.check_output(["otool", "-tv", path], text=True, timeout=30)
    path.with_suffix(".disasm").write_text(text)
    bodies = {}
    pattern = r"^_straight_(\w+):\n(.*?)(?=^_|\Z)"
    for name, body in re.findall(pattern, text, re.MULTILINE | re.DOTALL):
        bodies[name] = re.findall(r"^[\da-f]+\s+(.+)$", body, re.MULTILINE)
    return bodies


def compare(bodies, matched):
    for case in CASES:
        group = {v: bodies[f"{case}_{v}"] for v in VARIANTS}
        if not all(group.values()):
            raise AssertionError(f"empty body for {case}")
        if isinstance(group["hand"], list):
            print(case, "instruction counts", {k: len(v) for k, v in group.items()})
            opcodes = [line.split()[0] for line in group["hand"]]
            want = (
                ["fmul", "ret"]
                if case == "square"
                else ["fmul", "fadd", "fadd", "fmov", "fadd", "ret"]
            )
            if opcodes != want:
                raise AssertionError(f"review handwritten {case}: {opcodes}")
        same = {v for v, body in group.items() if body == group["hand"]}
        print(f"{case} bodies equal to hand: {', '.join(sorted(same))}")
        if APPLE_ARM and same != matched:
            raise AssertionError(
                f"{case}: expected {sorted(matched)}, got {sorted(same)}"
            )


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    if not APPLE_ARM:
        print(
            "Reported code shapes and contraction results only checked on Apple arm64."
        )
    expected = {"hand", "staged", "inline", "unroll"}
    policies = [("forced", []), ("automatic", ["-D", "FORCE_INLINE=false"])]
    for name, options in policies:
        print(f"contract=off, inlining={name}")
        path = build(name, "shared-lib", *options)
        check_values(c.CDLL(str(path)))
        if APPLE_ARM:
            matches = expected if name == "forced" else expected - {"unroll"}
            compare(apple_bodies(path), matches)

    print("LLVM IR, forced inlining")
    compare(llvm_bodies(build("forced", "llvm")), expected)
    if APPLE_ARM:
        print("Assembly, forced inlining, assertions disabled")
        path = build("unchecked", "shared-lib", "-D", "ASSERT=none")
        compare(apple_bodies(path), expected)

    # A counterexample when contraction is permitted. The optimizer may fuse
    # x*x + 2*x across instructions, changing the rounding on the static path.
    path = build("fast", "shared-lib", contraction="fast")
    lib = c.CDLL(str(path))
    results = {v: fn(WITNESS, *tail) for v, fn, tail in exports(lib, "poly")}
    print("contract=fast polynomial", {v: x.hex() for v, x in results.items()})
    if APPLE_ARM:
        bodies = apple_bodies(path)
        for variant, y in results.items():
            fused = any(op.startswith("fmadd") for op in bodies[f"poly_{variant}"])
            expected_y = 2.0**-53 if fused else 0.0
            if fused != (variant in expected) or not equal(y, expected_y):
                raise AssertionError(f"recheck contraction in poly_{variant}")


if __name__ == "__main__":
    main()
