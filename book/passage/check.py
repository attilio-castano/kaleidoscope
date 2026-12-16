"""Check the browser model against the research code and a built interpreter."""

import json
import math
from pathlib import Path
import subprocess
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(ROOT / "experiments/reassociation"))
from sums import PENTAGON, evaluate, rounded


def mojo(source):
    text = subprocess.check_output([ROOT / "build/kaleidoscope", source], text=True)
    return int(float(text))


def main():
    if not __debug__:
        raise SystemExit("Run with assertions enabled.")
    payload = json.loads(subprocess.check_output(["node", HERE / "check.cjs"]))
    assert json.dumps(PENTAGON) == json.dumps(payload["shapes"])
    fib = "def fib(x) if x < 3 then 1 else fib(x-1) + fib(x-2); "
    for i, value in enumerate([1, 1, 2, 3], 1):
        assert mojo(f"{fib} fib({i});") == value
    nodes = 0
    programs = set()
    for orbit in payload["orbits"]:
        a, b, c = orbit["values"]
        assert (2 * a, 2 * b) == (b, c)
        programs.add((orbit["source"], c))
    for probe in payload["probes"]:
        x, d = int(probe["x"]), probe["offset"]
        assert x == 2**probe["e"]
        assert x - math.nextafter(x, -math.inf) == probe["left"]
        assert math.nextafter(x, math.inf) - x == probe["right"]
        assert int(probe["exact"]) == x + d
        assert int(probe["value"]) == float(x + d)
        op = "+" if d >= 0 else "-"
        programs.add((f"{x} {op} {abs(d)};", int(probe["value"])))
    for case in payload["data"]:
        precision = case["p"]
        values = list(map(int, case["leaves"]))
        for t, row in zip(PENTAGON, case["results"], strict=True):
            steps = []

            def add(a, b):
                c = rounded(a + b, precision)
                steps.append([a, b, a + b, c, c - a - b])
                return c

            expected = evaluate(t, values, add)
            assert expected == int(row["value"])
            assert expected - sum(values) == int(row["error"])
            assert steps == [list(map(int, step)) for step in row["steps"]]
            nodes += len(steps)
            if precision == 53:
                programs.add((row["source"], expected))
                for a, b, _, c, _ in steps:
                    programs.add((f"{a} + {b};", c))
        if precision == 53 and case["kind"] in ("lost", "round", "small"):
            programs.add((f"{fib} {values[0]} + fib(4);", int(case["results"][3]["value"])))
    for source, answer in sorted(programs):
        assert mojo(source) == answer, source
    print(f"{nodes} additions at 50 precisions, {len(payload['probes'])} integer probes,"
          f" {len(programs) + 4} Mojo programs checked.")


if __name__ == "__main__":
    main()
