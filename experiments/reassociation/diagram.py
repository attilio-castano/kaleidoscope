"""Make a portable page from actual Chapter 3 evaluations and exact integers."""

from functools import cache
import json
from pathlib import Path
import subprocess

from sums import PENTAGON, check_sum

HERE = Path(__file__).resolve().parent
BUILD = HERE.parents[1] / "build"
M = 2**53
CASES = [
    ("Small integers", [1, 5, 10, 16],
     "Every intermediate sum fits. Both paths from A to C keep the answer exact."),
    ("Two exact trees", [1, 5, M, M + 6],
     "A and C are exact. Try to reach C from A without changing the answer along the way."),
    ("Lost ones", [M, 1, 1, 1],
     "A loses each one as it arrives. At C the three ones arrive together. "
     "The exact sum lies between representable numbers."),
    ("Round trip", [M + 2, 1, 1, 1],
     "A and C agree. Compare the route through B with the route through E and D. "
     "Only one route keeps the computed answer unchanged."),
]


@cache
def run(source):
    output = subprocess.check_output([BUILD / "kaleidoscope", source + ";"], text=True)
    return int(float(output.strip()))


def record(t, inputs):
    steps = []

    def visit(node):
        if isinstance(node, int):
            return "abcd"[node], str(inputs[node]), inputs[node]
        left, x, a = visit(node[0])
        right, y, b = visit(node[1])
        name = f"({left} + {right})"
        source = f"({x} + {y})"
        value = run(source)
        if value != check_sum(node, inputs):
            raise ValueError(f"interpreter and integer reference differ at {source}")
        # Preserve large exact integers as text even in a binary64 browser.
        steps.append(dict(expr=name[1:-1], value=str(value), local=value - (a + b)))
        return name, source, value

    _, source, result = visit(t)
    return dict(source=source + ";", steps=steps, error=result - sum(inputs))


def main():
    data = [
        dict(title=title, inputs=list(map(str, values)), note=note,
             total=str(sum(values)), trees=[record(t, values) for t in PENTAGON])
        for title, values, note in CASES
    ]
    template = (HERE / "pentagon.html.in").read_text()
    output = BUILD / "pentagon.html"
    output.write_text(template.replace("/*DATA*/", json.dumps(data)))
    print(f"{run.cache_info().misses} distinct expressions checked. Open {output}")


if __name__ == "__main__":
    main()
