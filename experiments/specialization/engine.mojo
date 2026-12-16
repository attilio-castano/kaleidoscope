"""One evaluator. Only the way we reach the next node changes."""

from std.builtin.globals import global_constant
from std.os import abort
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
    Node,
    Program,
    parse,
)


trait Cursor:
    """A node with up to three outgoing edges. Follow only defined edges."""

    def node(self) -> Node:
        ...

    def follow[edge: Int](self, x: Float64) -> Float64:
        ...


def _eval(here: Some[Cursor], x: Float64) -> Float64:
    var n = here.node()
    if n.kind == ARG:
        return x
    if n.kind == NUMBER:
        return n.value
    if n.kind == CALL:
        var arg = here.follow[1](x)
        return here.follow[0](arg)
    var a = here.follow[0](x)
    if n.kind == IF:
        if a != 0:
            return here.follow[1](x)
        return here.follow[2](x)
    var b = here.follow[1](x)
    if n.kind == ADD:
        return a + b
    if n.kind == SUB:
        return a - b
    if n.kind == MUL:
        return a * b
    if n.kind == DIV:
        return a / b
    if n.kind == LT:
        return 1.0 if a < b else 0.0
    abort()


def _target[edge: Int](n: Node, roots: Span[Int, _]) -> Int:
    # Edge 0 of a call is the callee's body, edge 1 its argument.
    # -1 marks a missing edge. Elaboration can request the type of a
    # continuation even for a branch _eval never takes.
    if n.kind == ARG or n.kind == NUMBER:
        return -1
    comptime if edge == 0:
        return roots[n.a] if n.kind == CALL else n.a
    elif edge == 1:
        return n.b
    else:
        return n.c if n.kind == IF else -1


@fieldwise_init
struct _Dynamic[o: ImmOrigin, r: ImmOrigin](Cursor):
    var nodes: Span[Node, Self.o]
    var roots: Span[Int, Self.r]
    var n: Node

    def node(self) -> Node:
        return self.n

    def follow[edge: Int](self, x: Float64) -> Float64:
        var dst = _target[edge](self.n, self.roots)
        if dst < 0:
            abort()
        var next = self.nodes[dst]
        return _eval(Self(self.nodes, self.roots, next), x)


def interpret(p: Program, x: Float64) -> Float64:
    """Evaluate the first function of a successfully parsed program."""
    if p.error or not p.roots:
        abort()
    var n = p.nodes[p.roots[0]]
    return _eval(_Dynamic(Span(p.nodes), Span(p.roots), n), x)


@fieldwise_init
struct _Static[p: Program, i: Int, outline: Bool](Cursor):
    def node(self) -> Node:
        return comptime (Self.p.nodes[Self.i])

    def follow[edge: Int](self, x: Float64) -> Float64:
        comptime n = Self.p.nodes[Self.i]
        comptime dst = _target[edge](n, Span(Self.p.roots))
        comptime if dst < 0:
            abort()
        elif Self.outline and edge == 0 and n.kind == CALL:
            return _body[Self.p, dst](x)
        else:
            return _eval(_Static[Self.p, dst, Self.outline](), x)


# Optional sharing policy. Route all calls to a particular definition
# through one non-inlined entry, including the first invocation.
@inline(.never)
def _body[p: Program, root: Int](x: Float64) -> Float64:
    return _eval(_Static[p, root, True](), x)


def specialize[
    source: StaticString, outline: Bool = False
](x: Float64) -> Float64:
    """Bind the source program and leave its input for runtime."""
    comptime p = parse(source)
    comptime if p.error != "":
        comptime assert False, String(p.error, " at byte ", p.offset)
    else:
        comptime root = p.roots[0]
        comptime if outline:
            return _body[p, root](x)
        else:
            return _eval(_Static[p, root, False](), x)


# Control. Compute and store the entire program at compile time, but
# keep the runtime cursor. No allocation or parsing per invocation.
def _pack[
    T: ImplicitlyCopyable, //, count: Int
](items: List[T]) -> Array[T, count]:
    def element(i: Int) {imm items} -> T:
        return items[i]

    return Array[T, count](fill_with=element)


def frozen[source: StaticString](x: Float64) -> Float64:
    """Give the ordinary evaluator a read-only, precomputed program."""
    comptime p = parse(source)
    comptime if p.error != "":
        comptime assert False, String(p.error, " at byte ", p.offset)
    else:
        ref nodes = global_constant[_pack[len(p.nodes)](p.nodes)]()
        ref roots = global_constant[_pack[len(p.roots)](p.roots)]()
        return _eval(_Dynamic(Span(nodes), Span(roots), nodes[roots[0]]), x)
