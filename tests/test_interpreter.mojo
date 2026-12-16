"""Run complete Kaleidoscope programs against independently chosen answers."""

from std.testing import TestSuite, assert_equal, assert_raises
from kaleidoscope.interpreter import call, evaluate
from kaleidoscope.resolution import resolve
from kaleidoscope.syntax import parse


def _run(source: StringSpan) raises -> Float64:
    return evaluate(resolve(parse(source)))


def test_grouping() raises:
    assert_equal(_run("1 + 2 * 3;"), 7.0)
    assert_equal(_run("(1 + 2) * 3;"), 9.0)
    assert_equal(_run("12 / 2 / 3;"), 2.0)
    assert_equal(_run("2 * 3 + 1 < 8;"), 1.0)
    assert_equal(_run("1 < 2 < 1;"), 0.0)
    assert_equal(_run("if 1 then 2 else 3 + 4;"), 2.0)
    assert_equal(_run("(if 1 then 2 else 3) + 4;"), 6.0)


def test_calls() raises:
    assert_equal(_run("def average(x y) (x+y)*.5; average(3,7);"), 5.0)
    assert_equal(_run("def two() 2; two();"), 2.0)
    assert_equal(_run("def f(x y) x-y; def g(x y) f(y,x)+x; g(3,7);"), 7.0)
    assert_equal(_run("def f(f) if f then f(0) else 2; f(1);"), 2.0)


def test_recursion() raises:
    assert_equal(
        _run("def fib(x) if x<3 then 1 else fib(x-1)+fib(x-2); fib(10);"), 55.0
    )
    assert_equal(
        _run(
            "def even(n) if n<1 then 1 else odd(n-1);"
            "def odd(m) if m<1 then 0 else even(m-1); even(13);"
        ),
        0.0,
    )


def test_only_one_arm_runs() raises:
    assert_equal(
        _run("def forever(x) forever(x); if 1 then 7 else forever(0);"), 7.0
    )
    assert_equal(
        _run("def forever(x) forever(x); if 0 then forever(0) else 9;"), 9.0
    )


def test_floating_point_conditions() raises:
    assert_equal(_run("if 0 / 0 then 7 else 9;"), 7.0)
    assert_equal(_run("if 0 / 0 < 1 then 7 else 9;"), 9.0)
    assert_equal(_run("if 0 / (0-1) then 7 else 9;"), 9.0)
    assert_equal(_run("0 / (0-1);").to_bits[.uint64](), UInt64(1) << 63)
    assert_equal(_run("1 / 0;"), Float64(FloatLiteral.infinity))


def test_separate_rounding() raises:
    # For x = -1 - 5 * 2^-29, a fused x*x + 2*x would select the other arm.
    # See experiments/specialization/straight for the rounding argument.
    assert_equal(
        _run("def f(x) if x*x + 2*x + 1 then 7 else 9; f(0-1-5/536870912);"),
        9.0,
    )


def test_host_calls() raises:
    var p = resolve(parse("def square(x) x*x;"))
    assert_equal(call(p, "square", [Float64(3)]), 9.0)
    assert_equal(call(p, "square", [Float64(4)]), 16.0)
    with assert_raises():
        _ = call(p, "square", List[Float64]())
    with assert_raises():
        _ = call(p, "nope", List[Float64]())
    with assert_raises():
        _ = evaluate(p)


def test_advance() raises:
    var p = resolve(
        parse(
            "def fib(x) if x < 3 then 1 else fib(x-1) + fib(x-2);"
            "def advance(x) if x < x + fib(3) then 7 else 9;"
            "def regroup(x) if x < (x + 1) + 1 then 7 else 9;"
        )
    )
    var inputs: List[Float64] = [Float64(1 << 53)]
    assert_equal(call(p, "advance", inputs), 7.0)
    assert_equal(call(p, "regroup", inputs), 9.0)


def test_pentagon() raises:
    # Follow both paths around the pentagon in experiments/reassociation.
    var p = resolve(
        parse(
            "def A(a b c d) ((a+b)+c)+d;"
            "def B(a b c d) (a+b)+(c+d);"
            "def C(a b c d) a+(b+(c+d));"
            "def D(a b c d) a+((b+c)+d);"
            "def E(a b c d) (a+(b+c))+d;"
        )
    )
    var m = 1 << 53
    var inputs: List[Float64] = [1, 5, Float64(m), Float64(m + 6)]
    var names = ["A", "B", "C", "D", "E"]
    var errors = [0, 4, 0, -4, -4]
    for i in range(5):
        var actual = call(p, names[i], inputs)
        assert_equal(actual, Float64(2 * m + 12 + errors[i]))


def main() raises:
    TestSuite.discover_tests[__functions_in_module()]().run()
