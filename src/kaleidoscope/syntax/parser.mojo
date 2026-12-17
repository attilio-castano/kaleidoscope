"""Read expressions with precedence climbing. Names are still names."""

from .diagnostic import Diagnostic
from .lexer import Token, tokenize
from .tree import Function, Name, Operator, Program


def parse(source: StringSpan) raises Diagnostic -> Program:
    """Read the entire source. No view into it escapes the parser."""
    var parser = _Parser(tokenize(source))
    parser.read_program()
    var result = Program()
    swap(result, parser.program)
    return result^


def _operator(text: StringSpan) -> Optional[Operator]:
    if text == "<":
        return Operator.less()
    if text == "+":
        return Operator.add()
    if text == "-":
        return Operator.subtract()
    if text == "*":
        return Operator.multiply()
    if text == "/":
        return Operator.divide()
    return None


struct _Parser[origin: ImmOrigin]:
    comptime Item = Token[Self.origin]
    var tokens: List[Self.Item]
    var pos: Int
    var program: Program

    def __init__(out self, var tokens: List[Self.Item]):
        self.tokens = tokens^
        self.pos = 0
        self.program = Program()

    def current(self) -> Self.Item:
        return self.tokens[self.pos]

    def take(mut self, spelling: StaticString) -> Bool:
        if self.current().text != spelling:
            return False
        self.pos += 1
        return True

    def expect(mut self, spelling: StaticString) raises Diagnostic:
        if not self.take(spelling):
            raise Diagnostic(
                self.current().start, String("expected '", spelling, "'")
            )

    def name(mut self) raises Diagnostic -> Name:
        var t = self.current()
        guard case .identifier() = t.kind else:
            raise Diagnostic(t.start, "expected a name")
        self.pos += 1
        return Name(String(t.text), t.start)

    def read_program(mut self) raises Diagnostic:
        while self.take("def"):
            var name = self.name()
            self.expect("(")
            var parameters = List[Name]()
            while not self.take(")"):
                parameters.append(self.name())
            var body = self.expression()
            self.expect(";")
            self.program.functions.append(Function(name^, parameters^, body))

        if case .end() = self.current().kind:
            if not self.program.functions:
                raise Diagnostic(
                    self.current().start, "expected a definition or expression"
                )
            return
        var result = self.expression()
        self.program.result = result
        self.expect(";")
        guard case .end() = self.current().kind else:
            raise Diagnostic(self.current().start, "expected end of program")

    def expression(mut self, minimum: Int = 1) raises Diagnostic -> Int:
        var left = self.primary()
        while case .some(op) = _operator(self.current().text):
            if op.precedence() < minimum:
                break
            self.pos += 1
            var right = self.expression(op.precedence() + 1)
            left = self.program.append(.binary(op, left, right))
        return left

    def primary(mut self) raises Diagnostic -> Int:
        if self.take("("):
            var inner = self.expression()
            self.expect(")")
            return inner
        if self.take("if"):
            var condition = self.expression()
            self.expect("then")
            var yes = self.expression()
            self.expect("else")
            var no = self.expression()
            return self.program.append(.conditional(condition, yes, no))

        var t = self.current()
        if case .number() = t.kind:
            var value: Float64
            try:
                value = Float64(t.text)
            except:
                raise Diagnostic(t.start, "invalid decimal")
            if value == FloatLiteral.infinity:
                raise Diagnostic(t.start, "number outside finite Float64 range")
            self.pos += 1
            return self.program.append(.number(value))
        if case .identifier() = t.kind:
            var name = self.name()
            if not self.take("("):
                return self.program.append(.variable(name^))
            var arguments = List[Int]()
            if not self.take(")"):
                arguments.append(self.expression())
                while self.take(","):
                    arguments.append(self.expression())
                self.expect(")")
            return self.program.append(.call(name^, arguments^))

        if self.pos > 0:
            var previous = self.tokens[self.pos - 1].text
            if _operator(previous):
                raise Diagnostic(
                    t.start,
                    String("expected an expression after '", previous, "'"),
                )
        raise Diagnostic(t.start, "expected an expression")
