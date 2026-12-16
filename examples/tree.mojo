"""Print expression numbers and the children of each expression."""

from std.sys import argv
from kaleidoscope.syntax import parse


def main() raises:
    var args = argv()
    var source = String("1 + 2 * 3;")
    if len(args) > 1:
        source = String(args[1])
    try:
        print(parse(source))
    except problem:
        print(problem.render(source))
