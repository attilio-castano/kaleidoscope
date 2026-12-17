"""Expect the same structure and errors before and after compilation."""

from std.testing import TestSuite, assert_equal
from kaleidoscope.syntax import Operator, Program, parse


def _inspect(source: StringSpan) -> String:
    try:
        return String(parse(source))
    except problem:
        return String(problem)


def _check[source: StaticString](expected: String) raises:
    comptime early = _inspect(source)
    assert_equal(materialize[early](), expected)
    assert_equal(_inspect(String(source)), expected)


def test_precedence() raises:
    _check["1 + 2 * 3;"](
        "#0 = 1.0\n#1 = 2.0\n#2 = 3.0\n#3 = #1 * #2\n#4 = #0 + #3\nresult = #4"
    )
    _check["(1 + 2) * 3;"](
        "#0 = 1.0\n#1 = 2.0\n#2 = #0 + #1\n#3 = 3.0\n#4 = #2 * #3\nresult = #4"
    )
    _check["a-b-c;"](
        "#0 = a\n#1 = b\n#2 = #0 - #1\n#3 = c\n#4 = #2 - #3\nresult = #4"
    )


def test_conditional() raises:
    _check["if x then y else z+1;"](
        "#0 = x\n#1 = y\n#2 = z\n#3 = 1.0\n#4 = #2 + #3\n#5 = if #0 then #1"
        " else #4\nresult = #5"
    )


def test_calls() raises:
    _check["def f(x y) x / y; f(1, two());"](
        "#0 = x\n#1 = y\n#2 = #0 / #1\n#3 = 1.0\n#4 = two()\n#5 = f(#3,"
        " #4)\ndef f(x y) = #2\nresult = #5"
    )
    _check["def forever(x) forever(x);"](
        "#0 = x\n#1 = forever(#0)\ndef forever(x) = #1\n"
    )


def _from_local_text() raises -> Program:
    var source = String("def square(x) x * x; square(3);")
    return parse(source)


def test_owned_names() raises:
    var p = _from_local_text()
    assert_equal(p.functions[0].name.text, "square")
    assert_equal(p.functions[0].parameters[0].start, 11)
    assert_equal(p.functions[0].body, 2)
    guard case .call(name, args) = p.nodes[4] else:
        raise Error("expected a call")
    assert_equal(name.text, "square")
    assert_equal(name.start, 21)
    assert_equal(args[0], 3)


def test_literal_rounding() raises:
    var p = parse("9007199254740993 + 9007199254740995;")
    guard case .number(a) = p.nodes[0] else:
        raise Error("expected a number")
    guard case .number(b) = p.nodes[1] else:
        raise Error("expected a number")
    assert_equal(a, Float64(9007199254740992))
    assert_equal(b, Float64(9007199254740996))
    var huge = String("9") * 309 + ";"
    assert_equal(
        _inspect(huge), "at byte 0: number outside finite Float64 range"
    )


def _literal_bits(source: StringSpan) -> Optional[UInt64]:
    try:
        var p = parse(source)
        if case .number(x) = p.nodes[0]:
            return x.to_bits[.uint64]()
    except:
        return None
    return None


def test_subnormal_literals() raises:
    # 5e-324 rounds to the least positive subnormal. 5e-325 rounds to zero.
    comptime for i in range(2):
        comptime text = String("0.") + "0" * (323 + i) + "5;"
        comptime early = _literal_bits(text)
        var expected = Optional[UInt64](UInt64(1 - i))
        assert_equal(materialize[early](), expected)
        assert_equal(_literal_bits(materialize[text]()), expected)


def test_construct_without_source() raises:
    var p = Program()
    var a = p.append(.number(1))
    var b = p.append(.number(2))
    var sum = p.append(.binary(Operator.add(), a, b))
    p.result = sum
    assert_equal(String(p), _inspect("1+2;"))


def test_diagnostics() raises:
    _check[""]("at byte 0: expected a definition or expression")
    _check["def square(x)\n    x * ;"](
        "at byte 22: expected an expression after '*'"
    )
    _check["def if(x) 1;"]("at byte 4: expected a name")
    _check["f(1,);"]("at byte 4: expected an expression")
    _check["f(1 2);"]("at byte 4: expected ')'")
    _check["(1+2;"]("at byte 4: expected ')'")
    _check["1"]("at byte 1: expected ';'")
    _check["1e3;"]("at byte 1: expected ';'")
    _check["1; 2;"]("at byte 3: expected end of program")
    _check["if 1 then 2;"]("at byte 11: expected 'else'")


def main() raises:
    TestSuite.discover_tests[__functions_in_module()]().run()
