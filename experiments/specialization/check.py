"""Give the compiled programs runtime bit patterns and compare to a Python oracle."""

import math
import operator
import platform
import random
import struct
import subprocess
import sys

from study import FLAGS, MOJO, OUT, build

WORK = OUT / "checks"
RNG = random.Random(20261216)
WITNESS = -1 - 5 * 2.0**-29
POLY = "def poly(x) x*x + 2*x + 1;"
BRANCH = "def choose(x) if x*x + 2*x + 1 then 7 else 9;"


def bits(x):
    return struct.unpack("q", struct.pack("d", x))[0]


def value(i):
    # argv carries signed integers, the result columns are unsigned.
    return struct.unpack("d", struct.pack("Q", i % 2**64))[0]


def fibonacci(x):
    a, b = 1, 1
    for _ in range(2, int(x)):
        a, b = b, a + b
    return float(b)


def reciprocal(x):
    return 1.0 / x if x else math.copysign(math.inf, x)


def expression(depth):
    """Generate a source string and meaning together, without parsing it."""
    if not depth:
        if RNG.randrange(2):
            return "x", lambda x: x
        n = RNG.randrange(16) / 4
        return str(n), lambda x: n
    a, f = expression(depth - 1)
    b, g = expression(RNG.randrange(depth))
    if RNG.randrange(4) == 0:
        return f"(if x < 0 then {a} else {b})", lambda x: f(x) if x < 0 else g(x)
    op, apply = RNG.choice(
        [
            ("+", operator.add),
            ("-", operator.sub),
            ("*", operator.mul),
            ("<", lambda a, b: float(a < b)),
        ]
    )
    return f"({a} {op} {b})", lambda x: apply(f(x), g(x))


def cases():
    edge = [
        0.0,
        -0.0,
        1.0,
        -1.0,
        math.inf,
        -math.inf,
        math.nan,
        sys.float_info.max,
        -sys.float_info.max,
        sys.float_info.min,
        math.ulp(0.0),
        -math.ulp(0.0),
        WITNESS,
    ]
    xs = edge + [value(RNG.getrandbits(64) - 2**63) for _ in range(128)]
    yield "def square(x) x*x;", lambda x: x * x, xs
    yield POLY, lambda x: x * x + 2 * x + 1, xs
    yield BRANCH, lambda x: 7 if x * x + 2 * x + 1 else 9, xs
    yield "def inv(x) 1 / x;", reciprocal, xs
    yield "def truth(x) if x then 1 else 0;", lambda x: float(bool(x)), xs
    yield "def twice(x) g(g(x)); def g(y) y-1;", lambda x: (x - 1) - 1, xs
    yield "def mean(x) (x+x)*.5;", lambda x: (x + x) * 0.5, xs
    # A caller can still use its own argument after making a call.
    yield (
        "def f(x) if x then g(x+1)+x else 9; def g(y) 1/y;",
        lambda x: reciprocal(x + 1) + x if x else 9,
        xs,
    )
    # These pairs agree for some inputs but describe different trees.
    yield "def f(x) x-1-2;", lambda x: (x - 1) - 2, xs
    yield "def f(x) x-(1-2);", lambda x: x - (1 - 2), xs
    yield "def f(x) (if x then 2 else 3)*4;", lambda x: (2 if x else 3) * 4, xs
    yield "def f(x) if x then 2 else 3*4;", lambda x: 2 if x else 3 * 4, xs
    yield "def fib(x) if x<3 then 1 else fib(x-1)+fib(x-2);", fibonacci, range(21)
    yield (
        (
            "def even(x) if x<1 then 1 else odd(x-1); "
            "def odd(y) if y<1 then 0 else even(y-1);"
        ),
        lambda x: 1 - x % 2,
        range(64),
    )
    # Each helper would diverge in the opposite arm. Never pass NaN here.
    yield (
        (
            "def choose(x) if x<0 then neg(x) else pos(x); "
            "def neg(x) if x<0 then 7 else neg(x); "
            "def pos(x) if x<0 then pos(x) else 9;"
        ),
        lambda x: 7 if x < 0 else 9,
        [-1, 0, 1],
    )
    for _ in range(12):
        expr, reference = expression(4)
        yield f"def f(x) {expr};", reference, xs


CLIENT = """
from std.sys import argv
from engine import frozen, interpret, specialize
from frontend import parse
from postorder import postorder, straight_line

def check[source: StaticString]() raises:
    var args = argv()
    var p = parse(args[2])
    if p.error:
        raise Error(p.error, " at byte ", p.offset)
    for i in range(3, len(args)):
        var x = Float64(from_bits=Int64(Int(args[i])))
        print(interpret(p, x).to_bits[.uint64](), frozen[source](x).to_bits[.uint64](),
              specialize[source](x).to_bits[.uint64](),
              specialize[source, True](x).to_bits[.uint64](), end=" ")
        comptime if straight_line(parse(source)):
            print(postorder[source](x).to_bits[.uint64]())
        else:
            print("-")

def main() raises:
    var index = Int(argv()[1])
"""


def check(programs, opt):
    source = WORK / "cases.mojo"
    target = WORK / f"cases{opt}"
    source.write_text(
        CLIENT
        + "".join(
            f'    if index == {i}:\n        check["{s}"]()\n'
            for i, (s, _, _) in enumerate(programs)
        )
    )
    build(source, target, opt=opt)
    n = 0
    extra = 0
    for i, (s, reference, inputs) in enumerate(programs):
        results = subprocess.check_output(
            [target, str(i), s, *(str(bits(x)) for x in inputs)], text=True, timeout=15
        ).splitlines()
        for x, row in zip(inputs, results, strict=True):
            expected = reference(float(x))
            for mode, field in zip(
                ("runtime", "frozen", "static", "outlined", "postorder"),
                row.split(),
                strict=True,
            ):
                if mode == "postorder":
                    if field == "-":
                        continue
                    extra += 1
                actual = int(field)
                if actual >= 2**63:
                    actual -= 2**64
                if actual != bits(expected) and not (
                    math.isnan(expected) and math.isnan(value(actual))
                ):
                    raise AssertionError((s, mode, x, expected, value(actual)))
                n += 1
    if extra < 6 * len(programs[0][2]):
        raise AssertionError("Expected at least six straight-line programs")
    print(
        f"O{opt}: {len(programs)} programs, {n - extra} core and {extra} postorder comparisons passed"
    )


def contraction():
    # A one-ulp difference in an intermediate result can change control flow.
    source, target = WORK / "fast.mojo", WORK / "fast"
    source.write_text(
        CLIENT + f'    if index == 0:\n        check["{POLY}"]()\n'
        f'    else:\n        check["{BRANCH}"]()\n'
    )
    build(source, target, contract="fast")
    for i, (program, expected) in enumerate(
        [
            (POLY, [0.0, 0.0, 2.0**-53, 2.0**-53, 2.0**-53]),
            (BRANCH, [9.0, 9.0, 7.0, 7.0]),
        ]
    ):
        words = subprocess.check_output(
            [target, str(i), program, str(bits(WITNESS))], text=True, timeout=10
        ).split()
        if words[-1] == "-":
            words.pop()
        print(
            f"contract=fast at {WITNESS.hex()}: {program}",
            [value(int(w)) for w in words],
        )
        if sys.platform == "darwin" and platform.machine() == "arm64":
            if list(map(int, words)) != list(map(bits, expected)):
                raise AssertionError("Review target-specific contraction behavior")


def reject():
    invalid = "def f(x) x * ;"
    message = "expected an expression at byte 13"
    straight = "requires one straight-line definition"
    for mode, program, diagnostic in [
        ("specialize", invalid, message),
        ("frozen", invalid, message),
        ("postorder", invalid, message),
        ("postorder", BRANCH, straight),
        ("postorder", "def f(x) f(x);", straight),
        ("postorder", "def f(x) x; def g(y) y;", straight),
    ]:
        module = "postorder" if mode == "postorder" else "engine"
        source = WORK / "invalid.mojo"
        source.write_text(
            f'from {module} import {mode}\n\ndef main():\n    print({mode}["{program}"](7))\n'
        )
        result = subprocess.run(
            [*MOJO, "build", *FLAGS, source, "-o", WORK / "invalid"],
            text=True,
            capture_output=True,
            check=False,
            timeout=60,
        )
        if result.returncode != 1 or diagnostic not in result.stderr:
            raise AssertionError(result.stderr)
    print("All three static entries reject malformed source at byte 13")
    print("Postorder also rejects branches, calls and multiple definitions")


if __name__ == "__main__":
    WORK.mkdir(parents=True, exist_ok=True)
    programs = list(cases())
    check(programs, 3)
    check(programs, 0)
    reject()
    contraction()
