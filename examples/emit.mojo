"""Print an MLIR module. Supply a complete source program as one argument."""

from std.sys import argv
from kaleidoscope.syntax import parse
from kaleidoscope.resolution import Resolved, resolve
from kaleidoscope.mlir import emit_mlir


def main() raises:
    var args = argv()
    var source = String("def advance(x) x + (1 + 1);")
    if len(args) > 1:
        source = String(args[1])
    var program: Resolved
    try:
        program = resolve(parse(source))
    except problem:
        raise Error(problem.render(source))
    print(emit_mlir(program))
