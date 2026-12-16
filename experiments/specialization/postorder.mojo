"""A third cursor for a single expression without calls or branches."""

from engine import Cursor, _eval
from frontend import CALL, IF, Node, Program, parse


def straight_line(p: Program) -> Bool:
    if p.error or len(p.roots) != 1:
        return False
    for n in p.nodes:
        if n.kind == CALL or n.kind == IF:
            return False
    return True


@fieldwise_init
struct _Registers[n: Node, o: ImmOrigin](Cursor):
    var values: Span[Float64, Self.o]

    def node(self) -> Node:
        return Self.n

    def follow[edge: Int](self, x: Float64) -> Float64:
        # Children have already been evaluated at the same input x.
        return self.values[Self.n.a if edge == 0 else Self.n.b]


def postorder[source: StaticString](x: Float64) -> Float64:
    """One temporary per node. Let the optimizer remove the array."""
    comptime p = parse(source)
    comptime if p.error != "":
        comptime assert False, String(p.error, " at byte ", p.offset)
    elif not straight_line(p):
        comptime assert False, "requires one straight-line definition"
    else:
        comptime count = len(p.nodes)
        var values = Array[Float64, count](fill=0)
        comptime for i in range(count):
            comptime n = p.nodes[i]
            values[i] = _eval(_Registers[n](Span(values)), x)
        return values[count - 1]
