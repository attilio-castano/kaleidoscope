"""Compare compile-time and runtime parsing and check independent expectations."""

from std.testing import TestSuite, assert_equal, assert_true

from frontend import (
    ADD,
    ARG,
    CALL,
    DIV,
    IF,
    LT,
    MUL,
    NUMBER,
    SUB,
    Program,
    parse,
)


def _check_both[source: StaticString]() raises -> Program:
    comptime p = parse(source)
    comptime assert p.error == "", String(p.error, " at byte ", p.offset)
    var text = String(source)
    var dynamic = parse(text)
    assert_equal(dynamic.error, "")
    assert_equal(len(dynamic.roots), comptime (len(p.roots)))
    assert_equal(len(dynamic.nodes), comptime (len(p.nodes)))
    comptime for i in range(len(p.roots)):
        assert_equal(dynamic.roots[i], comptime (p.roots[i]))
    comptime for i in range(len(p.nodes)):
        comptime n = p.nodes[i]
        var actual = dynamic.nodes[i]
        assert_equal(actual.kind, n.kind)
        assert_equal(actual.a, n.a)
        assert_equal(actual.b, n.b)
        assert_equal(actual.c, n.c)
        assert_equal(actual.value, n.value)
    return dynamic^


def test_precedence() raises:
    var p = _check_both["def f(x) x + 2 * 3 - .25 < (x / 4);"]()
    var expected = [
        ARG,
        NUMBER,
        NUMBER,
        MUL,
        ADD,
        NUMBER,
        SUB,
        ARG,
        NUMBER,
        DIV,
        LT,
    ]
    assert_equal(p.roots[0], 10)
    for i in range(len(expected)):
        assert_equal(p.nodes[i].kind, expected[i])
    assert_equal(p.nodes[5].value, 0.25)
    assert_equal(p.nodes[6].a, 4)
    assert_equal(p.nodes[10].b, 9)


def test_decimal_rounding() raises:
    # These integers lie exactly halfway between binary64 values.
    var p = _check_both["def f(x) 9007199254740993 + 9007199254740995;"]()
    assert_equal(p.nodes[0].value, Float64(9007199254740992))
    assert_equal(p.nodes[1].value, Float64(9007199254740996))


def test_decimal_overflow() raises:
    comptime source = String("def f(x) ") + "9" * 309 + ";"
    comptime p = parse(source)
    comptime assert p.error == "number outside finite Float64 range"
    var q = parse(materialize[source]())
    assert_equal(q.error, materialize[p.error]())
    assert_equal(q.offset, 9)


def test_subnormal() raises:
    # 5e-324 rounds to the least positive subnormal. 5e-325 rounds to zero.
    comptime prefix = String("def f(x) 0.") + "0" * 323
    comptime for suffix in range(2):
        comptime source = prefix + "0" * suffix + "5;"
        comptime p = parse(source)
        comptime assert p.error == ""
        comptime value = p.nodes[0].value
        var q = parse(materialize[source]())
        assert_equal(q.error, "")
        assert_equal(value.to_bits[.uint64](), UInt64(1 - suffix))
        assert_equal(
            q.nodes[0].value.to_bits[.uint64](), value.to_bits[.uint64]()
        )


def test_calls() raises:
    var p = _check_both[
        """
        # A forward reference and a cycle
        def even(n) if n < 1 then 1 else odd(n-1);
        def odd(m)  if m < 1 then 0 else even(m-1);
        """
    ]()
    assert_equal(len(p.roots), 2)
    for i in range(2):
        var body = p.nodes[p.roots[i]]
        assert_equal(body.kind, IF)
        assert_equal(p.nodes[body.a].kind, LT)
        assert_equal(p.nodes[body.b].value, Float64(1 - i))
        var call = p.nodes[body.c]
        assert_equal(call.kind, CALL)
        assert_equal(call.a, 1 - i)
        assert_equal(p.nodes[call.b].kind, SUB)


def _reject[source: StaticString](offset: Int) raises:
    comptime p = parse(source)
    comptime assert p.error != ""
    var text = String(source)
    var dynamic = parse(text)
    assert_equal(dynamic.error, materialize[p.error]())
    assert_equal(dynamic.offset, p.offset)
    assert_equal(dynamic.offset, offset)
    assert_true(len(dynamic.roots) == 0 and len(dynamic.nodes) == 0)


def test_errors() raises:
    _reject[""](0)
    _reject["def f(x) x * ;"](13)
    _reject["def f(x) x"](10)
    _reject["def f(x) missing(x);"](9)
    _reject["def f(x) x; def f(y) y;"](16)
    _reject["def f(x) y;"](9)
    _reject["def f(x) f();"](11)
    _reject["def f(x) f(x, x);"](12)
    _reject["def f(x y) x;"](8)
    _reject["def f(x) .;"](9)
    _reject["def f(x) 2.3.4;"](12)
    _reject["def f(x) 1e4;"](10)
    _reject["def f(x) π;"](9)
    _reject["def if(x) 1;"](4)
    _reject["def f(x) if x then 1;"](20)


def main() raises:
    TestSuite.discover_tests[__functions_in_module()]().run()
