"""Measure isolated binary64 kernels on Apple silicon. See results.md."""

import argparse
import csv
import ctypes as c
import json
import os
import platform
import random
import re
import shutil
import statistics
import subprocess
import sys
import tempfile
from pathlib import Path

from study import FLAGS, LAB, OUT, build

HERE = OUT / "costs"
BUILD_FLAGS = [*FLAGS, "-O3", "--fp-mode", "contract=off", "--emit", "shared-lib"]
SEED = 617
FIXED = {
    "square": ("def f(x) x*x;", "x*x", [1.25]),
    "poly": ("def f(x) x*x+2*x+1;", "x*x + 2*x + 1", [1.25]),
    "fib": (
        "def f(x) if x<3 then 1 else f(x-1)+f(x-2);",
        "1.0 if x < 3 else calculate(x-1) + calculate(x-2)",
        [10.0, 20.0],
    ),
    "even": (
        "def f(x) if x<1 then 1 else g(x-1); def g(y) if y<1 then 0 else f(y-1);",
        "1.0 if x < 1 else odd(x-1)",
        [100.0],
    ),
}
ODD = """
def odd(x: Float64) -> Float64:
    return 0.0 if x < 1 else calculate(x-1)
"""


def policies(name):
    all_programs = ("hand", "frozen", "static", "outlined")
    return all_programs if name in ("fib", "even") else (*all_programs, "postorder")


def horner(n):
    # n iterations, 4n + 1 nodes. x is always dynamic.
    expr = "(" * n + "x" + "*x+1)" * n
    return f"def f(x) {expr};", expr, [0.5]


def reference(name, x):
    if name == "square":
        return x * x
    if name == "poly":
        return x * x + 2 * x + 1
    if name == "fib":
        a, b = 1, 1
        for _ in range(2, int(x)):
            a, b = b, a + b
        return b
    if name == "even":
        return 1 - x % 2
    y = x
    for _ in range(int(name[1:])):
        y = y * x + 1
    return y


def client(name, policy, case):
    src, hand, _ = case
    expr = {
        "hand": hand,
        "frozen": f'frozen["{src}"](x)',
        "static": f'specialize["{src}"](x)',
        "outlined": f'specialize["{src}", True](x)',
        "postorder": f'postorder["{src}"](x)',
    }[policy]
    # Same imports and C boundary. No shared implementation between dylibs.
    text = f"""from engine import frozen, specialize
from postorder import postorder

@export
def calculate(x: Float64) abi(.c) -> Float64:
    return {expr}
"""
    return text + (ODD if name == "even" and policy == "hand" else "")


def disassemble(path):
    text = subprocess.check_output(["otool", "-tv", path], text=True)
    path.with_suffix(".disasm").write_text(text)
    return text


def compile_one(name, policy, case):
    stem = HERE / f"{name}_{policy}"
    src, lib = stem.with_suffix(".mojo"), stem.with_suffix(".dylib")
    src.write_text(client(name, policy, case))
    with tempfile.TemporaryDirectory(dir=HERE) as cache:
        # Set the cache on the child. Exclude Python, uv and inspection time.
        cmd = ["/usr/bin/time", "-lp", "mojo", "build", *BUILD_FLAGS, src, "-o", lib]
        env = dict(os.environ, MODULAR_CACHE_DIR=str(Path(cache).resolve()))
        result = subprocess.run(
            cmd, env=env, text=True, stderr=subprocess.PIPE, timeout=90, check=False
        )
        if result.returncode:
            raise RuntimeError(result.stderr[-3000:])
    seconds = float(re.search(r"real ([0-9.]+)", result.stderr)[1])
    rss = int(re.search(r"(\d+)\s+maximum resident set size", result.stderr)[1])
    sections = subprocess.check_output(["size", "-m", lib], text=True)
    size = int(re.search(r"Section __text: (\d+)", sections)[1])
    print(
        f"{name:8} {policy:10} {seconds:.2f}s {rss / 2**20:.1f}MiB {size}B", flush=True
    )
    constants = re.search(r"Section __const: (\d+)", sections)
    return seconds, rss, size, int(constants[1]) if constants else 0


def timed(cases, seed, writer):
    path = HERE / "batch.dylib"
    build(LAB / "batch.mojo", path, emit="shared-lib")
    if disassemble(path).count("\tblr\t") != 1:
        raise AssertionError("Recheck indirect call in batch loop")
    batch = c.CDLL(str(path)).time_batch
    batch.restype = c.c_ssize_t
    batch.argtypes = [c.c_void_p, c.c_double, c.c_ssize_t]
    jobs = []
    for name, case in cases.items():
        for mode in policies(name):
            lib = HERE / f"{name}_{mode}.dylib"
            disassemble(lib)
            f = c.CDLL(str(lib)).calculate
            f.restype, f.argtypes = c.c_double, [c.c_double]
            for x in [1.0, 2.0, 3.0, *case[2]]:
                if f(x) != reference(name, x):
                    raise AssertionError((name, mode, x, f(x), reference(name, x)))
            for x in case[2]:
                count = 1
                while count < 2**23 and batch(f, x, count) < 3_000_000:
                    count *= 2
                jobs.append((name, mode, f, x, count, []))
    for rep in range(11):
        seed.shuffle(jobs)
        for name, mode, f, x, count, samples in jobs:
            ns = batch(f, x, count)
            writer.writerow([name, mode, x, rep, count, ns])
            samples.append(ns / count)
    for name, mode, _, x, _, times in sorted(jobs, key=lambda j: (j[0], j[3], j[1])):
        print(
            f"{name}({x}) {mode}: {statistics.median(times):.2f} ns"
            f" [{min(times):.2f}, {max(times):.2f}]"
        )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repeats", type=int, default=3)
    parser.add_argument("--sizes", type=int, nargs="*", default=[1, 4, 16, 64])
    opt = parser.parse_args()
    if sys.platform != "darwin" or platform.machine() != "arm64":
        parser.error("requires Apple silicon and Xcode command-line tools")
    if not 1 <= opt.repeats <= 10 or any(not 1 <= n <= 128 for n in opt.sizes):
        parser.error("choose 1–10 repetitions and 1–128 Horner steps")
    HERE.mkdir(parents=True, exist_ok=True)
    cases = FIXED | {f"h{i}": horner(i) for i in opt.sizes}
    if shutil.which("mojo") != str(Path(sys.executable).with_name("mojo")):
        parser.error("run under uv run --locked --offline python")
    seed = random.Random(SEED)
    version = subprocess.check_output(["mojo", "--version"], text=True).strip()
    cpu = subprocess.check_output(
        ["sysctl", "-n", "machdep.cpu.brand_string"], text=True
    )
    metadata = {
        "compiler": version,
        "host": platform.platform(),
        "cpu": cpu.strip(),
        "python": platform.python_version(),
        "flags": BUILD_FLAGS,
        "seed": SEED,
        "sizes": opt.sizes,
        "repeats": opt.repeats,
    }
    print(metadata)
    (HERE / "metadata.json").write_text(json.dumps(metadata, indent=2) + "\n")
    pairs = [(name, mode) for name in cases for mode in policies(name)]
    with (HERE / "builds.csv").open("w") as log:
        writer = csv.writer(log)
        writer.writerow(
            ["case", "mode", "rep", "real_s", "rss_bytes", "text_bytes", "const_bytes"]
        )
        for rep in range(opt.repeats):
            seed.shuffle(pairs)
            for name, mode in pairs:
                result = compile_one(name, mode, cases[name])
                writer.writerow([name, mode, rep, *result])
                log.flush()
    with (HERE / "runs.csv").open("w") as log:
        writer = csv.writer(log)
        writer.writerow(["case", "mode", "input", "rep", "count", "batch_ns"])
        timed(cases, seed, writer)


if __name__ == "__main__":
    main()
