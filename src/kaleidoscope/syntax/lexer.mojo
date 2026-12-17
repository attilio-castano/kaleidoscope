"""Recognize tokens without copying their spelling or interpreting numbers."""

from .diagnostic import Diagnostic


union Kind(ImplicitlyCopyable):
    case identifier()
    case keyword()
    case number()
    case symbol()
    case end()


@fieldwise_init
struct Token[origin: ImmOrigin](ImplicitlyCopyable, Writable):
    """A view into source text, with its starting byte offset."""

    var kind: Kind
    var text: StringSpan[Self.origin]
    var start: Int

    def end(self) -> Int:
        return self.start + self.text.byte_length()

    def write_to(self, mut writer: Some[Writer]):
        writer.write("[", self.start, ", ", self.end(), ") ")
        match self.kind:
            case .identifier():
                writer.write("name")
            case .keyword():
                writer.write("keyword")
            case .number():
                writer.write("number")
            case .symbol():
                writer.write("symbol")
            case .end():
                writer.write("end")
                return
        writer.write(" '", self.text, "'")


def _digit(c: UInt8) -> Bool:
    return c >= UInt8(ord("0")) and c <= UInt8(ord("9"))


def _letter(c: UInt8) -> Bool:
    return (
        c >= UInt8(ord("a"))
        and c <= UInt8(ord("z"))
        or c >= UInt8(ord("A"))
        and c <= UInt8(ord("Z"))
        or c == UInt8(ord("_"))
    )


def _word(text: StringSpan) -> Kind:
    if text == "def" or text == "if" or text == "then" or text == "else":
        return .keyword()
    return .identifier()


def _decimal(data: Span[UInt8, _], start: Int) raises Diagnostic -> Int:
    """Return the first byte after the decimal."""
    var i = start
    var point = False
    while i < len(data):
        if data[i] == UInt8(ord(".")):
            if point:
                raise Diagnostic(i, "second decimal point")
            point = True
        elif not _digit(data[i]):
            break
        i += 1
    if point and i == start + 1:
        raise Diagnostic(start, "expected a digit in the decimal")
    return i


def tokenize[
    origin: ImmOrigin, //
](source: StringSpan[origin]) raises Diagnostic -> List[Token[origin]]:
    """Borrow token spellings from source. End with a zero-width end token."""
    var tokens = List[Token[origin]]()
    var data = source.as_bytes()
    var i = 0
    while i < len(data):
        var c = data[i]
        if c == 32 or c == 9 or c == 10 or c == 13:
            i += 1
            continue
        if c == UInt8(ord("#")):
            while i < len(data) and data[i] != 10:
                i += 1
            continue

        var start = i
        var kind: Kind
        if _letter(c):
            i += 1
            while i < len(data) and (_letter(data[i]) or _digit(data[i])):
                i += 1
            kind = _word(source[byte=start:i])
        elif _digit(c) or c == UInt8(ord(".")):
            i = _decimal(data, i)
            kind = .number()
        else:
            if c >= 128:
                raise Diagnostic(i, "expected an ASCII token")
            i += 1
            var symbol = source[byte=start:i]
            if symbol not in "+-*/<(),;":
                raise Diagnostic(
                    start, String("unexpected character '", symbol, "'")
                )
            kind = .symbol()
        tokens.append(Token(kind, source[byte=start:i], start))

    tokens.append(Token(Kind.end(), source[byte=i:i], i))
    return tokens^
