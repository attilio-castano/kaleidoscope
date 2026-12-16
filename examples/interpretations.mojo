"""Combine two interpretations of the arithmetic fragment in one walk."""

from std.sys import argv
from kaleidoscope.syntax import Program, parse


@fieldwise_init
struct Reading(Copyable):
    var spelling: String
    var operations: Int


def read_tree(p: Program, i: Int) raises -> Reading:
    match p.nodes[i]:
        case .number(value):
            return Reading(String(value), 0)
        case .variable(name):
            return Reading(name.text.copy(), 0)
        case .binary(op, left, right):
            var a = read_tree(p, left)
            var b = read_tree(p, right)
            return Reading(
                String("(", a.spelling, " ", op, " ", b.spelling, ")"),
                1 + a.operations + b.operations,
            )
        case .call(_, _) | .conditional(_, _, _):
            raise Error("this example only interprets arithmetic trees")


def main() raises:
    var args = argv()
    var source = String("x * x + 1;")
    if len(args) > 1:
        source = String(args[1])
    var p = parse(source)
    guard case .some(root) = p.result else:
        raise Error("expected a result expression")
    var answer = read_tree(p, root)
    print(answer.spelling)
    print("operations:", answer.operations)
