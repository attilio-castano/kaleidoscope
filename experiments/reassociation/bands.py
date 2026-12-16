"""Count faces in numerical bands directly, without masks or visibility tests."""

from collections import Counter
from functools import cache

from sums import masked_word


@cache
def extremes(children):
    """Optimal binary resolution of one node with these child ranges."""
    if len(children) == 1:
        return children[0]
    # Finite addition on these inputs is monotone. Left and right subtrees
    # are independent, so both endpoint sums are attainable for each split.
    lows, highs = [], []
    for cut in range(1, len(children)):
        a, b = extremes(children[:cut])
        c, d = extremes(children[cut:])
        lows.append(a + c)
        highs.append(b + d)
    return min(lows), max(highs)


def histogram(word):
    @cache
    def faces(i, j):
        """Group faces by (least result, greatest result, dimension)."""
        if j == i + 1:
            value = float(word[i])
            return Counter({(value, value, 0): 1})
        result = Counter()

        def extend(start, children, dim, count):
            if start == j:
                low, high = extremes(children)
                result[low, high, dim + len(children) - 2] += count
                return
            # The first child must leave room for at least one sibling.
            stop = j if not children else j + 1
            for end in range(start + 1, stop):
                for (a, b, d), ways in faces(start, end).items():
                    extend(end, children + ((a, b),), dim + d, count * ways)

        extend(i, (), 0, 1)
        return result

    return faces(0, len(word))


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Assertions must be enabled.")
    data = histogram(masked_word(4, 2))
    expected = {
        (2, 2): (432274, 6),
        (2, 3): (697304, -2),
        (1, 3): (4021396, 2),
        (0, 4): (13648869, 1),
    }
    for (a, b), target in expected.items():
        counts = Counter()
        for (low, high, dim), size in data.items():
            if a <= low and high <= b:
                counts[dim] += size
        chi = sum((-1)**d * size for d, size in counts.items())
        print(f"[{a}, {b}]: {counts[0]} vertices, {counts.total()} faces, chi = {chi}")
        assert (counts.total(), chi) == target
