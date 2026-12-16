"""Use the two generated expressions as input to the source specializer."""

from std.sys import argv

from direct import check_bits, numeric, tangent
from engine import specialize
from interpretations import SLOPE, VALUE


@export
def parsed_value(x: Float64) abi(.c) -> Float64:
    return specialize[VALUE](x)


@export
def parsed_slope(x: Float64) abi(.c) -> Float64:
    return specialize[SLOPE](x)


def main() raises:
    var args = argv()
    if len(args) < 2:
        raise Error("supply at least one input")
    print("x, parsed value, parsed tangent")
    for i in range(1, len(args)):
        var x = Float64(args[i])
        check_bits(parsed_value(x), numeric(x))
        check_bits(parsed_slope(x), tangent(x))
        print(x, parsed_value(x), parsed_slope(x))
