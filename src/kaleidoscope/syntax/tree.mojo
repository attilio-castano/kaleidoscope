"""An owned, printable program. Each child precedes its parent in the list."""


@fieldwise_init
struct Name(Copyable, Writable):
    var text: String
    var start: Int

    def write_to(self, mut writer: Some[Writer]):
        writer.write(self.text)


union Operator(ImplicitlyCopyable, Writable):
    case less()
    case add()
    case subtract()
    case multiply()
    case divide()

    def precedence(self) -> Int:
        match self:
            case .less():
                return 1
            case .add() | .subtract():
                return 2
            case .multiply() | .divide():
                return 3

    def write_to(self, mut writer: Some[Writer]):
        match self:
            case .less():
                writer.write("<")
            case .add():
                writer.write("+")
            case .subtract():
                writer.write("-")
            case .multiply():
                writer.write("*")
            case .divide():
                writer.write("/")


union Expr(Copyable, Writable):
    """The integers in these cases are expression numbers."""

    case number(Float64)
    case variable(Name)
    case binary(Operator, Int, Int)
    case call(Name, List[Int])
    case conditional(Int, Int, Int)

    def write_to(self, mut writer: Some[Writer]):
        match self:
            case .number(value):
                writer.write(value)
            case .variable(name):
                writer.write(name)
            case .binary(op, left, right):
                writer.write("#", left, " ", op, " #", right)
            case .call(name, arguments):
                writer.write(name, "(")
                for i in range(len(arguments)):
                    if i:
                        writer.write(", ")
                    writer.write("#", arguments[i])
                writer.write(")")
            case .conditional(condition, yes, no):
                writer.write("if #", condition, " then #", yes, " else #", no)


@fieldwise_init
struct Function(Copyable):
    var name: Name
    var parameters: List[Name]
    var body: Int


struct Program(Copyable, Writable):
    """Append complete function bodies in order, then the optional result."""

    var nodes: List[Expr]
    var functions: List[Function]
    var result: Optional[Int]

    def __init__(out self):
        self.nodes = List[Expr]()
        self.functions = List[Function]()
        self.result = None

    def append(mut self, var expr: Expr) -> Int:
        var index = len(self.nodes)
        self.nodes.append(expr^)
        return index

    def write_to(self, mut writer: Some[Writer]):
        for i in range(len(self.nodes)):
            writer.write("#", i, " = ", self.nodes[i], "\n")
        for f in self.functions:
            writer.write("def ", f.name, "(")
            for i in range(len(f.parameters)):
                if i:
                    writer.write(" ")
                writer.write(f.parameters[i])
            writer.write(") = #", f.body, "\n")
        if case .some(root) = self.result:
            writer.write("result = #", root)
