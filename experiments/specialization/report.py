"""Reduce a measurement run and compare machine code on Apple silicon."""

import csv
import json
import subprocess
from collections import defaultdict
from statistics import median

from measure import FIXED, HERE, horner, policies


def groups(file, *fields):
    groups = defaultdict(list)
    with (HERE / file).open() as source:
        for row in csv.DictReader(source):
            groups[tuple(row[key] for key in fields)].append(row)
    return groups


def stats(values):
    return [f"{f(values):.2f}" for f in (min, median, max)]


def text_words(name, mode):
    # Compare the entire __text section. The section addresses can differ.
    path = HERE / f"{name}_{mode}.dylib"
    dump = subprocess.check_output(["otool", "-t", path], text=True, timeout=15)
    lines = dump.splitlines()
    if lines[1] != "(__TEXT,__text) section":
        raise AssertionError(f"Unexpected otool output for {path}")
    return [int(word, 16) for row in lines[2:] for word in row.split()[1:]]


def check_repeats(rows, expected):
    if sorted(int(r["rep"]) for r in rows) != list(range(expected)):
        raise AssertionError("incomplete or repeated observations")


def summary():
    metadata = json.loads((HERE / "metadata.json").read_text())
    builds = groups("builds.csv", "case", "mode")
    runs = groups("runs.csv", "case", "mode", "input")
    cases = FIXED | {f"h{n}": horner(n) for n in metadata["sizes"]}
    for name, (_, _, inputs) in cases.items():
        hand = text_words(name, "hand")
        for mode in policies(name):
            group = builds.pop((name, mode))
            check_repeats(group, metadata["repeats"])
            [(code, data)] = {(b["text_bytes"], b["const_bytes"]) for b in group}
            body = text_words(name, mode)
            if not body or 4 * len(body) != int(code):
                raise AssertionError((name, mode, "inconsistent code size"))
            same = "yes" if hand == body else "no"
            build = stats([float(b["real_s"]) for b in group])
            rss = stats([int(b["rss_bytes"]) / 2**20 for b in group])
            for x in inputs:
                trials = runs.pop((name, mode, str(x)))
                check_repeats(trials, 11)
                times = stats([int(r["batch_ns"]) / int(r["count"]) for r in trials])
                yield [name, mode, x, code, data, same, *build, *rss, *times]
    if builds or runs:
        raise AssertionError("unexpected measurements")


if __name__ == "__main__":
    rows = list(summary())
    target = HERE / "summary.csv"
    with target.open("w", newline="") as output:
        writer = csv.writer(output, lineterminator="\n")
        writer.writerow(
            [
                "case",
                "mode",
                "input",
                "text_bytes",
                "const_bytes",
                "matches_hand",
                *(
                    f"{stat}_{unit}"
                    for unit in ("build_s", "rss_MiB", "ns_per_call")
                    for stat in ("min", "median", "max")
                ),
            ]
        )
        writer.writerows(rows)
    print(f"{len(rows)} comparisons in {target}")
