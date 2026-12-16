"""Ask Mojo to show the code it generates for one specialized function."""

from std.compile import compile_info
from std.sys import argv

from engine import frozen, specialize

# Change this definition, then rebuild. The executable takes x at runtime.
comptime SOURCE = "def square(x) x * x;"
comptime run = specialize[SOURCE]
comptime control = frozen[SOURCE]


def main() raises:
    var args = argv()
    if len(args) != 2:
        raise Error("supply a number, 'llvm', 'asm' or 'control'")
    if args[1] == "llvm":
        print(compile_info[run, emission_kind="llvm-opt"]().asm)
    elif args[1] == "asm":
        print(compile_info[run]().asm)
    elif args[1] == "control":
        print(compile_info[control]().asm)
    else:
        var x = Float64(args[1])
        print("frozen:", control(x), "specialized:", run(x))
