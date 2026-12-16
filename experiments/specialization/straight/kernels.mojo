"""Specialize two straight-line programs while leaving their argument unknown.

Instruction i produces register i. Both operands of a binary operation refer
to earlier registers. The final register holds the answer.
"""

from std.sys import get_defined_bool


comptime ARG = 0
comptime LIT = 1
comptime ADD = 2
comptime MUL = 3


@fieldwise_init
struct Op(ImplicitlyCopyable):
    var kind: Int
    var a: Int  # Literal for LIT, left register for ADD and MUL.
    var b: Int  # Right register for ADD and MUL.


comptime SQUARE: Array[Op, 2] = [Op(ARG, 0, 0), Op(MUL, 0, 0)]
comptime POLY: Array[Op, 7] = [
    Op(ARG, 0, 0),  # 0  x
    Op(MUL, 0, 0),  # 1  x * x
    Op(LIT, 2, 0),  # 2  2
    Op(MUL, 2, 0),  # 3  2 * x
    Op(ADD, 1, 3),  # 4  x * x + 2 * x
    Op(LIT, 1, 0),  # 5  1
    Op(ADD, 4, 5),  # 6  x * x + 2 * x + 1
]

# Repeat the comparison allowing the optimizer to decide what to inline.
comptime FORCE = get_defined_bool["FORCE_INLINE", True]()
comptime POLICY = InlineLevel.always if FORCE else InlineLevel.automatic


@inline(POLICY)
def step[n: Int](op: Op, r: Array[Float64, n], x: Float64) -> Float64:
    if op.kind == ARG:
        return x
    if op.kind == LIT:
        return Float64(op.a)
    if op.kind == ADD:
        return r[op.a] + r[op.b]
    return r[op.a] * r[op.b]


# Only the loop changes between these two evaluators.
@inline(POLICY)
def ordinary[n: Int](tape: Array[Op, n], x: Float64) -> Float64:
    var r = Array[Float64, n](fill=0.0)
    for i in range(n):
        r[i] = step(tape[i], r, x)
    return r[n - 1]


@inline(POLICY)
def unroll[n: Int](tape: Array[Op, n], x: Float64) -> Float64:
    var r = Array[Float64, n](fill=0.0)
    comptime for i in range(n):
        r[i] = step(tape[i], r, x)
    return r[n - 1]


# Now the tape itself is a parameter. Select each operation at compile time.
@inline(POLICY)
def staged[
    n: Int, //, tape: Array[Op, n], mlir: Bool = False
](x: Float64) -> Float64:
    var r = Array[Float64, n](fill=0.0)
    comptime for i in range(n):
        comptime op = tape[i]
        comptime if op.kind == ARG:
            r[i] = x
        elif op.kind == LIT:
            r[i] = Float64(op.a)
        elif op.kind == ADD:
            r[i] = r[op.a] + r[op.b]
        elif mlir:
            var a = r[op.a]._mlir_value
            var b = r[op.b]._mlir_value
            r[i] = Float64(
                mlir_value=__mlir_op[`pop.mul %{a}, %{b} : %{type_of(a)}`]
            )
        else:
            r[i] = r[op.a] * r[op.b]
    return r[n - 1]


# Trusted test ABI. Supply a non-null pointer to n valid, contiguous instructions.
# Each Op consists of three native signed integers in (kind, a, b) order.
comptime TapePointer[n: Int] = ImmPointer[Array[Op, n], ImmUntrackedOrigin]


@export
def straight_square_hand(x: Float64) abi(.c) -> Float64:
    return x * x


@export
def straight_square_dynamic(x: Float64, p: TapePointer[2]) abi(.c) -> Float64:
    return ordinary(p[], x)


@export
def straight_square_dynamic_unroll(
    x: Float64, p: TapePointer[2]
) abi(.c) -> Float64:
    return unroll(p[], x)


@export
def straight_square_ordinary(x: Float64) abi(.c) -> Float64:
    return ordinary(materialize[SQUARE](), x)


@export
def straight_square_unroll(x: Float64) abi(.c) -> Float64:
    return unroll(materialize[SQUARE](), x)


@export
def straight_square_staged(x: Float64) abi(.c) -> Float64:
    return staged[SQUARE](x)


@export
def straight_square_inline(x: Float64) abi(.c) -> Float64:
    return staged[SQUARE, True](x)


@export
def straight_poly_hand(x: Float64) abi(.c) -> Float64:
    return x * x + 2.0 * x + 1.0


@export
def straight_poly_dynamic(x: Float64, p: TapePointer[7]) abi(.c) -> Float64:
    return ordinary(p[], x)


@export
def straight_poly_dynamic_unroll(
    x: Float64, p: TapePointer[7]
) abi(.c) -> Float64:
    return unroll(p[], x)


@export
def straight_poly_ordinary(x: Float64) abi(.c) -> Float64:
    return ordinary(materialize[POLY](), x)


@export
def straight_poly_unroll(x: Float64) abi(.c) -> Float64:
    return unroll(materialize[POLY](), x)


@export
def straight_poly_staged(x: Float64) abi(.c) -> Float64:
    return staged[POLY](x)


@export
def straight_poly_inline(x: Float64) abi(.c) -> Float64:
    return staged[POLY, True](x)
