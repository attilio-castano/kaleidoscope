"""Read source at either stage, keeping source borrows local to the parser."""

from .syntax import ADD, ARG, CALL, DIV, IF, LT, MUL, NUMBER, SUB, Node, Program


def parse(source: StringSpan) -> Program:
    """Return the resolved program or its first diagnostic, never a partial tree.
    """
    var parser = _Parser(source)
    var result = Program()
    try:
        parser.definitions()
        swap(result, parser.program)
    except e:
        result.error = String(e)
        result.offset = parser.start
    return result^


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


struct _Parser[origin: ImmOrigin]:
    comptime Text = StringSpan[Self.origin]
    var source: Self.Text
    var start: Int
    var end: Int
    var formal: Self.Text
    var program: Program
    var names: List[Self.Text]
    var calls: List[Tuple[Int, Self.Text, Int]]

    def __init__(out self, source: Self.Text):
        self.source = source
        self.start = 0
        self.end = 0
        self.formal = source[byte=0:0]
        self.program = Program()
        self.names = List[Self.Text]()
        self.calls = List[Tuple[Int, Self.Text, Int]]()

    def token(self) -> Self.Text:
        return self.source[byte = self.start : self.end]

    def advance(mut self) raises:
        var s = self.source.as_bytes()
        while self.end < len(s):
            var c = s[self.end]
            if c == 32 or c == 9 or c == 10 or c == 13:
                self.end += 1
            elif c == UInt8(ord("#")):
                while self.end < len(s) and s[self.end] != 10:
                    self.end += 1
            else:
                break

        self.start = self.end
        if self.end == len(s):
            return
        var first = s[self.end]
        if first >= 128:
            raise Error("expected an ASCII token")
        if _letter(first):
            while self.end < len(s) and (
                _letter(s[self.end]) or _digit(s[self.end])
            ):
                self.end += 1
        elif _digit(first) or first == UInt8(ord(".")):
            while self.end < len(s) and _digit(s[self.end]):
                self.end += 1
            if self.end < len(s) and s[self.end] == UInt8(ord(".")):
                self.end += 1
                while self.end < len(s) and _digit(s[self.end]):
                    self.end += 1
                if self.end < len(s) and s[self.end] == UInt8(ord(".")):
                    self.start = self.end
                    raise Error("second decimal point")
            if self.token() == ".":
                raise Error("expected digits in decimal literal")
        else:
            self.end += 1

    def expect(mut self, expected: StaticString) raises:
        if self.token() != expected:
            raise Error("expected '", expected, "'")
        self.advance()

    def identifier(self) raises -> Self.Text:
        var t = self.token()
        if (
            not t
            or not _letter(t.as_bytes()[0])
            or t == "def"
            or t == "if"
            or t == "then"
            or t == "else"
        ):
            raise Error("expected an identifier")
        return t

    def definitions(mut self) raises:
        self.advance()
        while True:
            self.expect("def")
            var name = self.identifier()
            if name in self.names:
                raise Error("duplicate function '", name, "'")
            self.names.append(name)
            self.advance()
            self.expect("(")
            self.formal = self.identifier()
            self.advance()
            self.expect(")")
            var body = self.expr()
            self.program.roots.append(body)
            self.expect(";")
            if not self.token():
                break

        # A call may refer to a later definition, even in a cycle.
        for call in self.calls:
            guard case .some(id) = self.names.try_index(call[1]) else:
                self.start = call[2]
                raise Error("undefined function '", call[1], "'")
            self.program.nodes[call[0]].a = id

    def emit(
        mut self,
        kind: Int,
        a: Int = 0,
        b: Int = 0,
        c: Int = 0,
        value: Float64 = 0,
    ) -> Int:
        var id = len(self.program.nodes)
        self.program.nodes.append(Node(kind, a, b, c, value))
        return id

    def expr(mut self, minimum: Int = 1) raises -> Int:
        var left = self.primary()
        while True:
            var t = self.token()
            var op: Int
            var precedence: Int
            if t == "<":
                op = LT
                precedence = 1
            elif t == "+" or t == "-":
                op = ADD if t == "+" else SUB
                precedence = 2
            elif t == "*" or t == "/":
                op = MUL if t == "*" else DIV
                precedence = 3
            else:
                break
            if precedence < minimum:
                break
            self.advance()
            var right = self.expr(precedence + 1)
            left = self.emit(op, left, right)
        return left

    def primary(mut self) raises -> Int:
        var t = self.token()
        if t == "(":
            self.advance()
            var id = self.expr()
            self.expect(")")
            return id
        if t == "if":
            self.advance()
            var condition = self.expr()
            self.expect("then")
            var yes = self.expr()
            self.expect("else")
            var no = self.expr()
            return self.emit(IF, condition, yes, no)
        if not t:
            raise Error("expected an expression")
        var first = t.as_bytes()[0]
        if _digit(first) or first == UInt8(ord(".")):
            var value = Float64(t)
            if value == FloatLiteral.infinity:
                raise Error("number outside finite Float64 range")
            self.advance()
            return self.emit(NUMBER, value=value)
        if not _letter(first):
            raise Error("expected an expression")
        var name = self.identifier()
        var offset = self.start
        self.advance()
        if self.token() == "(":
            self.advance()
            var arg = self.expr()
            self.expect(")")
            var id = self.emit(CALL, b=arg)
            self.calls.append((id, name, offset))
            return id
        if name != self.formal:
            self.start = offset
            raise Error("unknown variable '", name, "'")
        return self.emit(ARG)
