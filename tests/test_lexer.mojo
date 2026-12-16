"""Check token boundaries, classification and mistakes at both stages."""

from std.testing import TestSuite, assert_equal
from kaleidoscope.syntax import tokenize


def _summary(source: StringSpan) -> String:
    var result = String()
    try:
        for t in tokenize(source):
            result += String(t, "\n")
    except problem:
        return problem.render(source)
    return result^


def test_word_boundaries() raises:
    var text = String("if if2 _then x_3 def then else Def")
    var tokens = tokenize(text)
    assert_equal(len(tokens), 9)
    for i in [0, 4, 5, 6]:
        guard case .keyword() = tokens[i].kind else:
            raise Error("expected keyword")
    for i in [1, 2, 3, 7]:
        guard case .identifier() = tokens[i].kind else:
            raise Error("expected identifier")
    assert_equal(tokens[2].text, "_then")
    assert_equal(tokens[7].text, "Def")
    assert_equal(tokens[8].start, text.byte_length())


def test_spans_and_kinds() raises:
    comptime sample = "fib(x-1)"
    comptime transcript = _summary(sample)
    var source = String(sample)
    var expected = String(
        "[0, 3) name 'fib'\n[3, 4) symbol '('\n[4, 5) name 'x'\n",
        "[5, 6) symbol '-'\n[6, 7) number '1'\n[7, 8) symbol ')'\n",
        "[8, 8) end\n",
    )
    assert_equal(materialize[transcript](), expected)
    assert_equal(_summary(source), expected)
    for t in tokenize(source):
        assert_equal(t.text, source[byte = t.start : t.end()])


def test_decimals_keep_spelling() raises:
    var tokens = tokenize("01.20 .5 4. 2x 1e3")
    var words = ["01.20", ".5", "4.", "2", "x", "1", "e3", ""]
    assert_equal(len(tokens), len(words))
    for i in range(len(words)):
        assert_equal(tokens[i].text, words[i])
    for i in [0, 1, 2, 3, 5]:
        guard case .number() = tokens[i].kind else:
            raise Error("expected number")


def test_symbols_and_comments() raises:
    var tokens = tokenize("\t# π\r\n+-*/<(),;# no newline")
    assert_equal(len(tokens), 10)
    for i in range(9):
        guard case .symbol() = tokens[i].kind else:
            raise Error("expected symbol")
        assert_equal(tokens[i].start, i + 7)
    guard case .end() = tokens[9].kind else:
        raise Error("expected end")
    assert_equal(tokens[9].end(), 28)
    assert_equal(_summary(""), "[0, 0) end\n")
    assert_equal(_summary("  # hi"), "[6, 6) end\n")


def test_errors() raises:
    comptime bad = "# π\n\t1.2.3;\r\n"
    comptime message = _summary(bad)
    var expected = String(
        "line 2, byte 9: second decimal point\n\t1.2.3;\n\t   ^"
    )
    assert_equal(materialize[message](), expected)
    assert_equal(_summary(String(bad)), expected)
    assert_equal(
        _summary("."), "line 1, byte 0: expected a digit in the decimal\n.\n^"
    )
    assert_equal(
        _summary("xπ"), "line 1, byte 1: expected an ASCII token\nxπ\n ^"
    )
    assert_equal(
        _summary("@"), "line 1, byte 0: unexpected character '@'\n@\n^"
    )


def main() raises:
    TestSuite.discover_tests[__functions_in_module()]().run()
