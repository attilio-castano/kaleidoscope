"""Compare the interpretations without the parser or the specializer."""

from std.math import isfinite, isnan
from std.sys import argv
from std.testing import assert_equal, assert_true

from interpretations import (
    Expression,
    Number,
    SLOPE,
    SYMBOLIC,
    VALUE,
    differentiate,
    polynomial,
)


@export
def handwritten(x: Float64) abi(.c) -> Float64:
    return x * x + 2 * x + 1


@export
def numeric(x: Float64) abi(.c) -> Float64:
    return polynomial(Number(x), Number(1)).value


@export
def discard_tangent(x: Float64) abi(.c) -> Float64:
    return differentiate(Number(x), Number(1), Number(0)).value.value


@export
def tangent(x: Float64) abi(.c) -> Float64:
    return differentiate(Number(x), Number(1), Number(0)).tangent.value


def check_bits(actual: Float64, expected: Float64) raises:
    if isnan(expected):
        assert_true(isnan(actual))
    else:
        assert_equal(actual.to_bits(), expected.to_bits())


def main() raises:
    comptime expression = polynomial(Expression("x"), Expression(1))
    comptime assert expression.text == SYMBOLIC.value.text
    comptime assert VALUE == "def f(x) (((x*x)+(2*x))+1);"
    comptime assert SLOPE == "def df(x) ((((1*x)+(x*1))+((0*x)+2))+0);"
    print(materialize[VALUE]())
    print(materialize[SLOPE]())
    var args = argv()
    if len(args) < 2:
        raise Error("supply at least one input")
    print("x, value, tangent, 2*x+2")
    for i in range(1, len(args)):
        var x = Float64(args[i])
        check_bits(numeric(x), handwritten(x))
        check_bits(discard_tangent(x), handwritten(x))
        var simplified = 2 * x + 2
        if isfinite(x):
            check_bits(tangent(x), simplified)
        else:
            # The product rule contains 0*x. It affects the result at infinity.
            assert_true(isnan(tangent(x)))
        print(x, numeric(x), tangent(x), simplified)
