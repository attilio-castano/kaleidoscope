"""A flat, postorder representation of unary function definitions."""

comptime NUMBER = 0
comptime ARG = 1
comptime ADD = 2
comptime SUB = 3
comptime MUL = 4
comptime DIV = 5
comptime LT = 6
comptime IF = 7
comptime CALL = 8


@fieldwise_init
struct Node(ImplicitlyCopyable):
    """Binary and IF nodes use child indices in source order. CALL stores
    the function number in a and argument node in b. NUMBER uses value.
    """

    var kind: Int
    var a: Int
    var b: Int
    var c: Int
    var value: Float64


struct Program(Copyable):
    """On success, roots[i] is the body of the i-th definition. On failure,
    error describes the problem at the zero-based byte offset in the source.
    """

    var nodes: List[Node]
    var roots: List[Int]
    var error: String
    var offset: Int

    def __init__(out self):
        self.nodes = List[Node]()
        self.roots = List[Int]()
        self.error = String()
        self.offset = 0
