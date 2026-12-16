"""Compile a definition once. Supply its argument on the command line."""

from std.sys import argv
from engine import interpret, specialize
from frontend import parse

comptime SOURCE = """
def fib(x)
    if x < 3 then
        1
    else
        fib(x-1) + fib(x-2);
"""

comptime fib = specialize[SOURCE]


def main() raises:
    var args = argv()
    if len(args) != 2:
        raise Error("usage: fib <integer from 0 through 30>")
    var n = Int(args[1])
    if n < 0 or n > 30:
        raise Error("choose an integer from 0 through 30")
    var x = Float64(n)
    var answer = fib(x)
    var program = parse(SOURCE)
    if program.error:
        raise Error(program.error)
    var expected = interpret(program, x)
    if answer != expected:
        raise Error("specialization disagrees with interpretation")
    print("fib(", n, ") = ", answer, sep="")
