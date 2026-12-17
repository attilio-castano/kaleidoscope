"""Check Theorem C by deleting brackets, independently of the local face rule."""

import argparse
from collections import Counter

from sums import trees

# Intervals are half-open. Cut j separates leaves j-1 and j. A face is
# the set of its proper, nonsingleton brackets. The root is implicit.
type Interval = tuple[int, int]
type Face = frozenset[Interval]


def brackets(t, paths, ancestors=0):
    """Record ancestor cuts of each leaf, returning the bracket set and span."""
    if isinstance(t, int):
        paths[t] = ancestors
        return set(), (t, t + 1)
    left, right = t
    first = right
    while isinstance(first, tuple):
        first = first[0]
    active = ancestors | (1 << (first - 1))
    a, (i, j) = brackets(left, paths, active)
    b, (cut, end) = brackets(right, paths, active)
    assert j == cut
    return a | b | {(i, end)}, (i, end)


class Faces:
    def __init__(self, n):
        self.n = n
        self.root = (0, n)
        self.paths = []
        self.faces: list[Face] = []
        for tree in trees(0, n):
            path = [0] * n
            spans, _ = brackets(tree, path)
            self.paths.append(path)
            self.faces.append(frozenset(spans - {self.root}))

        # Append cofaces breadth first, so every facet precedes its cofaces.
        self.index = {f: i for i, f in enumerate(self.faces)}
        self.upper = []
        self.lower = [[] for _ in self.faces]
        for i, face in enumerate(self.faces):
            cofaces = []
            for edge in face:
                g = face - {edge}
                if g not in self.index:
                    self.index[g] = len(self.faces)
                    self.faces.append(g)
                    self.lower.append([])
                j = self.index[g]
                self.lower[j].append(i)
                cofaces.append(j)
            self.upper.append(cofaces)

    def match(self, j):
        """Check the proposed order once in the unrestricted face lattice."""
        pairs = []
        remaining = set()
        for i, face in enumerate(self.faces):
            path = sorted(
                ((a, b) for a, b in face if a < j < b),
                key=lambda z: z[1] - z[0],
            )
            a, b = path[0] if path else self.root
            left = j - a == 1 or (a, j) in face
            right = b - j == 1 or (j, b) in face
            if left and right:
                if path:
                    partner = self.index[face - {(a, b)}]
                    pairs.append((len(face), -len(path), i, partner))
                else:
                    remaining.add(i)

        live = set(range(len(self.faces)))
        for _, _, i, partner in sorted(pairs):
            assert i in live and partner in live
            assert live.intersection(self.upper[i]) == {partner}
            assert live.isdisjoint(self.upper[partner])
            live.remove(i)
            live.remove(partner)
        assert live == remaining
        return [(i, partner) for _, _, i, partner in pairs]

    def extrema(self, mask):
        # Compute extrema from vertices and incidence only. This deliberately
        # does not use the claimed rules for nodes of arity greater than two.
        lo = [
            sum(1 << i for i, cuts in enumerate(path) if not cuts & mask)
            for path in self.paths
        ]
        hi = lo.copy()
        for facets in self.lower[len(self.paths):]:
            a, b = (1 << self.n) - 1, 0
            for i in facets:
                a &= lo[i]
                b |= hi[i]
            lo.append(a)
            hi.append(b)
        return lo, hi

    def check_lift(self, lo, hi):
        # Seven leaves a(b(c(d((ef)g)))). Only d and g can be visible.
        face = frozenset({(1, 7), (2, 7), (3, 7), (4, 7), (4, 6)})
        images = Counter(
            (lo[i], hi[i]) for i, f in enumerate(self.faces) if f <= face
        )
        assert images == {(0, 0): 24, (0, 72): 8}


def check(n):
    lattice = Faces(n)
    matches = [lattice.match(j) for j in range(1, n)]
    feasible = 0
    for mask in range(1 << (n - 1)):
        lo, hi = lattice.extrema(mask)
        if n == 7 and mask == 0b010011:
            lattice.check_lift(lo, hi)
        for j, pairs in enumerate(matches):
            # Subcomplexes inherit freeness and the order, provided pairs
            # survive together. Test this for all constraints at once.
            if mask & (1 << j):
                # No required leaves. Only upper visibility matters.
                assert all(hi[p] == hi[q] for p, q in pairs)
            else:
                # If either neighboring leaf is required, it must already
                # be guaranteed in p. Both extrema must then be unchanged.
                neighbors = 3 << j
                assert all(
                    not lo[p] & neighbors or (lo[p] == lo[q] and hi[p] == hi[q])
                    for p, q in pairs
                )
        # Count feasible specifications independently from binary vertices.
        # A leaf set is allowed if required bits are on and forbidden bits off.
        outputs = set(lo[:len(lattice.paths)])
        all_leaves = (1 << n) - 1
        for required in range(1 << n):
            candidates = [v for v in outputs if required & v == required]
            if not candidates:
                continue
            forbidden = all_leaves ^ required
            while True:
                feasible += any(not v & forbidden for v in candidates)
                if not forbidden:
                    break
                forbidden = (forbidden - 1) & (all_leaves ^ required)

    print(f"{n} leaves: {len(lattice.faces)} faces, {feasible} feasible constraints")
    return feasible


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Assertions must be enabled.")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--through", type=int, choices=range(2, 10), default=7)
    args = parser.parse_args()
    counts = [check(n) for n in range(2, args.through + 1)]
    assert counts == [8, 40, 196, 920, 4208, 19024, 85648, 385184][:len(counts)]
    print("Total feasible constraints:", sum(counts))
