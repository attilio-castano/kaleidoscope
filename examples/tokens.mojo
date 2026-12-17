"""Print a token stream. Pass one quoted source string to change the example."""

from std.sys import argv
from kaleidoscope.syntax import tokenize


def main() raises:
    var args = argv()
    var source = String("fib(x-1)")
    if len(args) > 1:
        source = String(args[1])
    try:
        for token in tokenize(source):
            print(token)
    except problem:
        print(problem.render(source))
