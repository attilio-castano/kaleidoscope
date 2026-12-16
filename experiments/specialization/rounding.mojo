"""Walk a whole interval of binary64 inputs, including both neighbors."""

from std.sys import argv

from engine import frozen, specialize

comptime POLY = "def f(x) x*x + 2*x + 1;"
comptime CHOICE = "def f(x) if x*x + 2*x + 1 then 7 else 9;"

# Exactly the positive integers satisfying 2^50 < k^2 < 2^51.
comptime FIRST = (1 << 25) + 1
comptime LAST = 47453132


# Keep each function visible in the executable, independent of the test loop.
@export
@inline(.never)
def frozen_poly(x: Float64) abi(.c) -> Float64:
    return frozen[POLY](x)


@export
@inline(.never)
def static_poly(x: Float64) abi(.c) -> Float64:
    return specialize[POLY](x)


@export
@inline(.never)
def frozen_choice(x: Float64) abi(.c) -> Float64:
    return frozen[CHOICE](x)


@export
@inline(.never)
def static_choice(x: Float64) abi(.c) -> Float64:
    return specialize[CHOICE](x)


def main() raises:
    comptime assert LAST * LAST < (1 << 51)
    comptime assert (LAST + 1) * (LAST + 1) > (1 << 51)
    var args = argv()
    if len(args) != 2 or (args[1] != "fused" and args[1] != "separate"):
        raise Error("supply the expected arithmetic, 'fused' or 'separate'")
    var expect_fusion = args[1] == "fused"
    comptime step = Float64(1) / Float64(1 << 53)
    var changed = 0
    for k in range(FIRST - 1, LAST + 2):
        # Increment the significand of -1, giving x = -1 - k * 2^-52.
        var x = Float64(from_bits=UInt64(0xBFF0000000000000) + UInt64(k))

        # The lower neighbor has a tie in the fused sum. The upper
        # neighbor rounds the separately computed square upward.
        var separate = Float64(0) if k <= LAST else 2 * step
        var fused = Float64(0) if k < FIRST else step
        var expected = fused if expect_fusion else separate
        var a = frozen_poly(x)
        var b = static_poly(x)
        var c = frozen_choice(x)
        var d = static_choice(x)
        if (
            a.to_bits() != separate.to_bits()
            or b.to_bits() != expected.to_bits()
            or c != (9.0 if separate == 0 else 7.0)
            or d != (9.0 if expected == 0 else 7.0)
        ):
            raise Error("unexpected result at k=", k, " with x=", x)
        if c != d:
            changed += 1
    print("inputs", LAST - FIRST + 3, "changed branches", changed)
