"""Name lookup and diagnostics are independent of evaluation."""

from std.testing import TestSuite, assert_equal
from kaleidoscope.syntax import Operator, Program, parse
from kaleidoscope.resolution import resolve


def _inspect(text: StringSpan) -> String:
    try:
        var p = resolve(parse(text))
        return String(p.targets)
    except problem:
        return String(problem)


def _check[text: StaticString](expected: String) raises:
    comptime early = _inspect(text)
    assert_equal(materialize[early](), expected)
    assert_equal(_inspect(String(text)), expected)


def test_slots_and_functions() raises:
    # The first call targets function 1. Its arguments read slots 1 and 0.
    _check["def swap(x y) diff(y, x); def diff(a b) a-b; swap(3,4);"](
        "[1, 0, 1, 0, 1, -1, -1, -1, 0]"
    )
    _check["def f(f) if f then f(0) else f;"]("[0, -1, 0, 0, -1]")


def test_duplicate_declarations() raises:
    _check["def f(x) x; def f(y) y;"]("at byte 16: duplicate function 'f'")
    _check["def f(x x) x;"]("at byte 8: duplicate parameter 'x'")


def test_bad_references() raises:
    _check["def f(x) y;"]("at byte 9: unknown variable 'y'")
    _check["def f(x) x; x;"]("at byte 12: unknown variable 'x'")
    _check["if 1 then 7 else ghost();"](
        "at byte 17: undefined function 'ghost'"
    )
    _check["def f(a b) a; f(1);"](
        "at byte 14: expected 2 arguments for 'f', got 1"
    )
    _check["def f(a) a; f();"]("at byte 12: expected 1 argument for 'f', got 0")
    _check["def f() 0; f(2);"](
        "at byte 11: expected 0 arguments for 'f', got 1"
    )


def test_invalid_tree() raises:
    var p = Program()
    var a = p.append(.number(1))
    var b = p.append(.binary(Operator.add(), a, 1))
    p.result = b
    try:
        _ = resolve(p^)
    except problem:
        assert_equal(problem.message, "invalid child #1 at expression #1")
        return
    raise Error("accepted a self-reference")


def main() raises:
    TestSuite.discover_tests[__functions_in_module()]().run()
