"""Produce the Part I exhibits from the same program as examples/run.mojo."""

from std.sys import argv
from kaleidoscope.syntax import tokenize, parse
from kaleidoscope.resolution import resolve
from kaleidoscope.interpreter import evaluate, call


def main() raises:
    var args = argv()
    var source = args[1]
    for token in tokenize(source):
        print(token)
    var p = resolve(parse(source))
    print(p.program)
    print(p.targets)
    print(evaluate(p))
    for n in range(1, 11):
        print(call(p, "fib", [Float64(n)]))
