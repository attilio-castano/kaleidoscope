"""Check what the backtick template form of __mlir_op accepts on this host."""

import platform
import re
import subprocess
import sys

from study import FLAGS, MOJO, OUT

WORK = OUT / "inline"
MUL = "pop.mul %{a}, %{b} : %{type_of(a)}"
ADD = "pop.add %{t}, %{a} : %{type_of(t)}"
HEADER = """@export
def probe(x: Float64, y: Float64) abi(.c) -> Float64:
    var a = x._mlir_value
    var b = y._mlir_value
"""


def probe(name, template, *, prefix="", diagnostic=None, expected=None):
    path = WORK / f"{name}.mojo"
    asm = path.with_suffix(".s")
    result = f"    return Float64(mlir_value=__mlir_op[{template}])\n"
    path.write_text(HEADER + prefix + result)
    p = subprocess.run(
        [
            *MOJO,
            "build",
            *FLAGS,
            "-O3",
            "--fp-mode",
            "contract=off",
            "--emit",
            "asm",
            path,
            "-o",
            asm,
        ],
        text=True,
        check=False,
        capture_output=True,
        timeout=60,
    )
    if diagnostic:
        path.with_suffix(".log").write_text(p.stderr)
        if p.returncode != 1 or diagnostic not in p.stderr:
            raise AssertionError((path, diagnostic, p.stderr[:700]))
        print(name, "rejected as expected", diagnostic)
    else:
        if p.returncode != 0:
            raise AssertionError(p.stderr)
        if sys.platform == "darwin" and platform.machine() == "arm64":
            actual = re.findall(r"^\t([a-z]+)\b", asm.read_text(), re.MULTILINE)
            if actual != expected:
                raise AssertionError((path, actual, expected))
        print(name, "compiled")


if __name__ == "__main__":
    WORK.mkdir(parents=True, exist_ok=True)
    probe("one", f"`{MUL}`", expected=["fmul", "ret"])
    probe(
        "composed",
        f"`{ADD}`",
        prefix=f"    var t = __mlir_op[`{MUL}`]\n",
        expected=["fmul", "fadd", "ret"],
    )
    probe(
        "string",
        "text",
        prefix=f'    comptime text = "{MUL}"\n',
        diagnostic="template chunk must be a backtick string",
    )
    probe("pair", f"`{MUL} {MUL}`", diagnostic="expected exactly one op")
    probe(
        "arith",
        f"`{MUL.replace('pop.mul', 'arith.mulf')}`",
        diagnostic="dialect `arith` is not registered",
    )
