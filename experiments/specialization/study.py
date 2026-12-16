"""Small shared helpers for the source experiment. Run from the project root."""

import subprocess
from pathlib import Path

LAB = Path("experiments/specialization")
OUT = Path("build/specialization")
MOJO = ["uv", "run", "--locked", "--offline", "mojo"]
FLAGS = ["-j", "2", "-I", str(LAB), "--Werror"]


def run(*cmd, timeout=90, **options):
    print("+", *cmd, flush=True)
    return subprocess.run(cmd, check=True, text=True, timeout=timeout, **options)


def build(source, target, *extra, emit="exe", opt=3, contract="off"):
    run(
        *MOJO,
        "build",
        *FLAGS,
        "--fp-mode",
        f"contract={contract}",
        f"-O{opt}",
        "--emit",
        emit,
        *extra,
        source,
        "-o",
        target,
    )
    if not target.stat().st_size:
        raise RuntimeError(f"Empty output: {target}")
