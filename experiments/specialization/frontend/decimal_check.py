"""Check decimal parsing at both stages against exact integer arithmetic."""

import random
import struct
import subprocess
from pathlib import Path

LAB = Path(__file__).resolve().parents[1]
ROOT = LAB.parents[1]
OUT = ROOT / "build/specialization/frontend"
INF = 0x7FF0000000000000
ONE = 1023 << 52
MIN_NORMAL = 1 << 52
EDGES = (0, 1, MIN_NORMAL - 1, MIN_NORMAL, ONE, ONE + 1, INF - 2, INF - 1)


def expected(text):
    """Round a nonnegative decimal to binary64, nearest with ties to even."""
    integer, _, fraction = text.partition(".")
    m, d = int(integer + fraction), 10 ** len(fraction)
    if m == 0:
        return 0

    # Locate the binade, then express the exact value in units of its spacing.
    e = m.bit_length() - d.bit_length()
    if m << max(0, -e) < d << max(0, e):
        e -= 1
    if e > 1023:
        return INF
    e = max(e, -1022)  # Subnormals share the smallest normal spacing.
    d <<= max(0, e - 52)
    q, r = divmod(m << max(0, 52 - e), d)
    if 2 * r > d or (2 * r == d and q % 2):
        q += 1
    # Include the leading significand bit in q. A carry advances the exponent.
    return ((e + 1022) << 52) + q


def decimal(m, places):
    if not places:
        return str(m)
    digits = str(m).zfill(places + 1)
    return digits[:-places] + "." + digits[-places:]


def near_midpoint(bits, extra):
    """Decimal neighbors of the exact tie above this binary64 bit pattern."""
    exponent = max(1, bits >> 52) - 1023 - 52
    mantissa = bits % MIN_NORMAL + (MIN_NORMAL if bits >= MIN_NORMAL else 0)
    places = max(0, 1 - exponent)
    # (2 * mantissa + 1) * 2**(exponent - 1), converted exactly to decimal.
    m = ((2 * mantissa + 1) << max(0, exponent - 1)) * 5**places
    for delta in (-1, 0, 1):
        yield decimal(m * 10**extra + delta, places + extra)


def corpus():
    rng = random.Random(116503)
    for edge in EDGES:
        for extra in (0, 1, 100, 300, 1100):
            yield from near_midpoint(edge, extra)
    for _ in range(4000):
        yield from near_midpoint(rng.randrange(INF), rng.choice([0, 1, 3, 20]))
    for _ in range(30000):
        digits = rng.choice([rng.randint(1, 20), rng.randint(1, 440)])
        m = rng.randrange(10 ** (digits - 1), 10**digits)
        places = rng.choice([0, digits, rng.randrange(380), rng.randrange(digits)])
        yield "0" * rng.randrange(12) + decimal(m, places)


DRIVER = """from frontend import parse
from std.sys import argv

def bits(text: StringSpan) -> UInt64:
    var p = parse(String("def f(x) ", text, ";"))
    if p.error == "number outside finite Float64 range":
        return 0x7ff0000000000000
    if p.error or p.nodes[0].value == FloatLiteral.infinity:
        return 0xffffffffffffffff
    return p.nodes[0].value.to_bits[.uint64]()

def main() raises:
{checks}
    with open(argv()[1], "r") as file:
        var text = file.read()
        for line in text.splitlines():
            print(bits(line))
"""


def main():
    hard = ["0.1", ".1", "1.", "9007199254740993", "9007199254740995", "9" * 309]
    for edge in EDGES:
        hard.extend(near_midpoint(edge, 10))
    checks = "\n".join(
        f'    comptime assert bits("{s}") == UInt64({expected(s):#x})' for s in hard
    )
    texts = list(dict.fromkeys([*hard, *corpus()]))
    OUT.mkdir(parents=True, exist_ok=True)
    src, exe, data = OUT / "decimal.mojo", OUT / "decimal", OUT / "decimals.in"
    src.write_text(DRIVER.format(checks=checks))
    data.write_text("\n".join(texts) + "\n")
    subprocess.run(
        [
            "uv",
            "run",
            "--locked",
            "--offline",
            "mojo",
            "build",
            "-j",
            "2",
            "-O3",
            "--fp-mode",
            "contract=off",
            "-I",
            LAB,
            src,
            "-o",
            exe,
        ],
        cwd=ROOT,
        check=True,
        timeout=120,
    )
    lines = subprocess.check_output([exe, data], text=True, timeout=60).splitlines()
    for s, actual in zip(texts, lines, strict=True):
        want = expected(s)
        python = struct.unpack(">Q", struct.pack(">d", float(s)))[0]
        if want != python or int(actual) != want:
            raise AssertionError((s, hex(want), hex(python), hex(int(actual))))
    print(
        f"Decimal literals passed at compile time ({len(hard)}) and runtime ({len(texts)})."
    )


if __name__ == "__main__":
    main()
