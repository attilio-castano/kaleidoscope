"""Reassociation with fixed leaf order. Only the Python standard library."""

from collections import Counter
from functools import cache
from math import comb
from sys import float_info

type Tree = int | tuple[Tree, Tree]


@cache
def trees(i: int, j: int) -> tuple[Tree, ...]:
    """All binary trees on the leaves i through j-1, in order."""
    if j == i + 1:
        return (i,)
    return tuple(
        (left, right)
        for cut in range(i + 1, j)
        for left in trees(i, cut)
        for right in trees(cut, j)
    )


def rotations(t: Tree):
    """Generate each undirected edge once, oriented to the right."""
    if isinstance(t, int):
        return
    left, right = t
    if isinstance(left, tuple):
        a, b = left
        yield a, (b, right)
    for child in rotations(left):
        yield child, right
    for child in rotations(right):
        yield left, child


def rounded(n: int, precision: int) -> int:
    """Round a signed integer to p significant bits, with unbounded exponent."""
    magnitude = abs(n)
    step = 1 << max(0, magnitude.bit_length() - precision)
    q, remainder = divmod(magnitude, step)
    if 2 * remainder > step or (2 * remainder == step and q % 2):
        q += 1
    return (-1 if n < 0 else 1) * q * step


def evaluate(t: Tree, values, add):
    if isinstance(t, int):
        return values[t]
    return add(evaluate(t[0], values, add), evaluate(t[1], values, add))


def check_sum(t, values, precision=53):
    """Check every addition, even when later rounding hides its error."""
    def add(a, b):
        ref = rounded(a + b, precision)
        if precision == 53:
            actual = float(a) + float(b)
            assert actual == ref, (a, b, ref, actual)
        return ref

    return evaluate(t, values, add)


# Order around the boundary, starting at the left comb.
PENTAGON = (
    (((0, 1), 2), 3),
    ((0, 1), (2, 3)),
    (0, (1, (2, 3))),
    (0, ((1, 2), 3)),
    ((0, (1, 2)), 3),
)


def pentagon():
    cycle = PENTAGON
    edges = {frozenset((t, u)) for t in trees(0, 4) for u in rotations(t)}
    assert edges == {frozenset((cycle[i - 1], t)) for i, t in enumerate(cycle)}

    def errors(m, p):
        values = [1, 5, m, m + 6]
        return [check_sum(t, values, p) - sum(values) for t in cycle]

    for p in range(4, 19):
        for m in range(1 << p, 2 << p, 8):
            assert errors(m, p) == [0, 4, 0, -4, -4], (m, p)
    for m in [1 << 53, 3 << 52, (1 << 54) - 8]:
        assert errors(m, 53) == [0, 4, 0, -4, -4]
    print("Pentagon errors A–E:", errors(1 << 53, 53))


def masked_word(k, r):
    m = 1 << 110
    return [m, r - k, -m, 1] + [m, -m, 1] * (k - 1)


def decoration(values):
    """Mark cuts by the prefix coefficient of M. Assign one bit per unit."""
    m = max(values)
    coefficient = 0
    masked = set()
    units = {}
    for i, value in enumerate(values):
        if value == 1:
            units[i] = 1 << len(units)
        coefficient += (value == m) - (value == -m)
        assert coefficient in (0, 1)
        if coefficient:
            masked.add(i + 1)
    assert coefficient == 0
    return masked, units


def visibility(t: Tree, masked, units):
    """Return the right boundary of the subtree and the surviving unit bits."""
    if isinstance(t, int):
        return t + 1, units.get(t, 0)
    cut, left = visibility(t[0], masked, units)
    end, right = visibility(t[1], masked, units)
    return end, 0 if cut in masked else left | right


def delete_runs(k):
    """Predicted quotient edges from the longer surviving list to the shorter."""
    for s in range(1 << k):
        bits = [1 << i for i in range(k) if s & (1 << i)]
        for i in range(len(bits)):
            for j in range(i + 1, len(bits) + 1):
                yield s, s - sum(bits[i:j])


def components(k):
    values = masked_word(k, k // 2)
    assert all(float(x) == x for x in values)
    masked, units = decoration(values)
    n = len(values)
    vertices = trees(0, n)
    index = {v: i for i, v in enumerate(vertices)}
    sums = [check_sum(v, values) for v in vertices]
    sets = [visibility(v, masked, units)[1] for v in vertices]
    assert all(s.bit_count() == result for s, result in zip(sets, sums))

    # Build components from numerical equality alone. Then test the proposed
    # classification in both directions, including the quotient adjacency.
    parent = list(range(len(vertices)))

    def root(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    edges = 0
    quotient = set()
    for i, v in enumerate(vertices):
        for u in rotations(v):
            j = index[u]
            edges += 1
            if sums[i] == sums[j]:
                parent[root(i)] = root(j)
            else:
                a, b = sets[i], sets[j]
                quotient.add((max(a, b), min(a, b)))

    pairs = {(root(i), s) for i, s in enumerate(sets)}
    assert len(pairs) == len({p for p, _ in pairs}) == len(set(sets)) == 2**k
    assert quotient == set(delete_runs(k))
    assert len(quotient) == k * (k + 3) * 2**k // 8
    assert len(vertices) == comb(2 * n - 2, n - 1) // n
    assert edges * 2 == len(vertices) * (n - 2)
    counts = Counter(sums)
    components = Counter(s.bit_count() for _, s in pairs)
    print(f"{n} leaves: {len(vertices)} trees, {edges} edges, {len(quotient)} quotient edges")
    print("  trees by result:     ", [counts[j] for j in range(k + 1)])
    print("  components by result:", [components[j] for j in range(k + 1)])


if __name__ == "__main__":
    if not __debug__ or (float_info.radix, float_info.mant_dig) != (2, 53):
        raise SystemExit("Use Python with assertions and binary64 floats.")
    pentagon()
    for k in (2, 3, 4):
        components(k)
