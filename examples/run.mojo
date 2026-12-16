"""Evaluate Fibonacci or a program supplied on the command line."""

from std.sys import argv
from kaleidoscope.interpreter import evaluate
from kaleidoscope.resolution import Resolved, resolve
from kaleidoscope.syntax import parse


def main() raises:
    var source = String(
        """def fib(x)
    if x < 3 then
        1
    else
        fib(x-1) + fib(x-2);

fib(10);"""
    )
    var args = argv()
    if len(args) > 1:
        source = String(args[1])
    var program: Resolved
    try:
        program = resolve(parse(source))
    except problem:
        print(problem.render(source))
        return
    if program.program.result:
        print(evaluate(program))
    else:
        print("Definitions ready. Add a final expression such as fib(10);")
