"""Inspect the program graph and the code Mojo generates from it."""

from std.compile import compile_info
from std.sys import argv, get_defined_bool, get_defined_string

from engine import frozen, specialize
from frontend import ADD, ARG, CALL, DIV, IF, LT, MUL, NUMBER, SUB, parse

# Pass -D 'PROGRAM=def ...;' when building. Supply x only after compilation.
comptime SOURCE = get_defined_string["PROGRAM", "def square(x) x * x;"]()
comptime run = specialize[SOURCE, get_defined_bool["OUTLINE"]()]
comptime control = frozen[SOURCE]


def show_nodes() raises:
    var p = parse(SOURCE)
    print("roots", p.roots)
    var names = {ADD: "+", SUB: "-", MUL: "*", DIV: "/", LT: "<"}
    for i in range(len(p.nodes)):
        var n = p.nodes[i]
        if n.kind == ARG:
            print(i, "argument")
        elif n.kind == NUMBER:
            print(i, "number", n.value)
        elif n.kind == CALL:
            print(i, "call body", p.roots[n.a], "with", n.b)
        elif n.kind == IF:
            print(i, "if", n.a, "then", n.b, "else", n.c)
        else:
            print(i, names[n.kind], n.a, n.b)


def main() raises:
    var args = argv()
    if len(args) != 2:
        raise Error("supply a number, 'nodes', 'llvm', 'asm' or 'control'")
    if args[1] == "nodes":
        show_nodes()
    elif args[1] == "llvm":
        print(compile_info[run, emission_kind="llvm-opt"]().asm)
    elif args[1] == "asm":
        print(compile_info[run]().asm)
    elif args[1] == "control":
        print(compile_info[control]().asm)
    else:
        var x = Float64(args[1])
        print("frozen:", control(x), "specialized:", run(x))
