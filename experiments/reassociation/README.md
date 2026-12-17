# The geometry of floating-point reassociation

*Can two trees agree on the exact answer and still have no way to get
from one expression to the other without making a rounding error?*

[All investigations](../README.md) · [The two compiler paths](../../docs/roadmap.md#what-well-build)

Start in [Chapter 3](../../book/03-interpreter.md#does-grouping-matter-for-addition)
to see how moving parentheses changes a branch. The [interpreter tests](../../tests/test_interpreter.mojo)
run the five trees below as actual Kaleidoscope functions.

For an interactive route into this question, follow [The shape of a sum](../../book/passage/README.md)
from the call tree of `fib(4)` to the two routes around the pentagon.
Change the precision from four bits to 53 and see what stays fixed.

## Run the diagram

After [setup](../../docs/development.md), build the interpreter and use it
to prepare a self-contained page. From the repository root run

```sh
mkdir -p build
uv run --locked mojo build --fp-mode contract=off -I src examples/run.mojo -o build/kaleidoscope
uv run --locked python experiments/reassociation/diagram.py
```

Open `build/pentagon.html` locally in a browser. Try **Round trip** and
compare the two routes from A to C. Select a vertex to inspect the three
rounded additions or copy its expression into the interpreter.

[The generator](diagram.py) runs the Chapter 3 executable on the fully
parenthesized subexpressions, compares the answers against an integer
reference and embeds the records in a [template](pentagon.html.in).
The page displays those observations offline. Rebuild after editing the
interpreter. The two errors we show have different meanings. A step error
compares with the exact sum of the already rounded children. The vertex
error compares with the exact sum of the four original inputs.

## Five ways to add four numbers

Keep the leaves in order. At each internal node, add in binary64 and round
to nearest, breaking ties to even. Label each tree by the difference between
its result and the exact sum. Try $a=1$, $b=5$, $c=2^{53}$ and $d=c+6$.

```text
                       A   0
                     /       \
                   /           \
              E  −4             B  +4
                 \             /
                   D  −4 ── C  0
```

| Vertex | Expression |
| --- | --- |
| A | `((a+b)+c)+d` |
| B | `(a+b)+(c+d)` |
| C | `a+(b+(c+d))` |
| D | `a+((b+c)+d)` |
| E | `(a+(b+c))+d` |

Every edge moves one pair of parentheses by the rule
$(xy)z\leftrightarrow x(yz)$. The two exact vertices are isolated among exact
answers. Any path between them incurs a maximum absolute error of four.
Three leaves have just one edge, so four is minimal.

Here's a way to check an entire family by hand. For precision $p\ge4$,
let $M$ be any multiple of eight in $[2^p,2^{p+1}-8]$ and take $c=M$.
Assume enough exponent range. The spacing around $M$ on its right is two
and above $2M$ it is four. The exact sum is $S=2M+12$.

- **A** forms $6$ and then $M+6$, both exactly, and ends at $S$.
- **B** rounds $2M+6$ to $2M+8$, then $2M+14$ to $2M+16$.
- **C** starts with the same $2M+8$, but adding five rounds to $S$.
  The last one disappears.
- **D** and **E** both round $M+5$ to $M+4$. In E the next one disappears
  there. Both trees round $2M+10$ to $2M+8$, where the last one in D
  disappears.

This gives $2^{50}$ positive binary64 examples. The discrepancy arises
without cancellation. Equality on an input says nothing by itself about
equality as functions, or the validity of the individual steps of a rewrite.

## From one pentagon to many trees

The free magma on an alphabet consists of binary trees. Forgetting brackets
maps it to the free semigroup of nonempty words. Interpretation in a semigroup
factors uniquely through this map. The pentagon shows why rounded addition
cannot do this in general. The trees above **one fixed word** form the
vertices of an associahedron. How much can we still forget?

[FPRev, Section 4.1](https://www.usenix.org/system/files/atc25-xie.pdf) recovers
information about an unknown reduction tree by burying small numbers under
two large opposite summands. We repeat the masks and vary the tree instead.
Choose a larger $M=2^{110}$ for this experiment. One block has two outcomes.

```text
(M + (−M)) + 1  →  1
 M + ((−M) + 1) →  0
```

With four blocks, insert $-2$ between the first $M$ and $-M$. The exact sum
is two. There are 208,012 trees. Of these, 18,478 return two, distributed among
six connected components. Each component remembers **which two** ones
survived, even when rotations cross block boundaries.

## Reproduce the computation

Use CPython 3.13 with assertions enabled. No external packages or compiler
are needed. Run from the repository root.

```sh
python3 experiments/reassociation/sums.py
```

[The program](sums.py) enumerates every rotation edge, builds components
using numerical equality alone and checks their classification by visible
sets. At every internal node it compares binary64 addition with an independent
integer rounding calculation. The integer model assumes exact
integer leaves and enough exponent range. It also checks all 65,534 choices
of $M$ above for precisions 4 through 18 and three examples at precision 53.

| Leaves | Trees | Edges | Components by result, starting at zero | Edges after contraction |
| ---: | ---: | ---: | --- | ---: |
| 7 | 132 | 330 | 1, 2, 1 | 5 |
| 10 | 4,862 | 19,448 | 1, 3, 3, 1 | 18 |
| 13 | 208,012 | 1,144,066 | 1, 4, 6, 4, 1 | 56 |

We first reproduced all three numerical checks and the diagram from an archive
of `4979726` on Apple silicon with CPython 3.13.5, uv 0.12.5 and Mojo
1.3.0rc1 (`14506857`). That version checked the final sum against the
integer model. The node-by-node check gives the same counts. Find the
script revision in any checkout with
`git log -1 --format=%H -- experiments/reassociation/sums.py`.

## Read the arguments

1. [Visibility and the rotation graph](visibility.md) derives the decoration
   from floating-point masking, classifies equal-answer components and
   determines the edges between them. The universal property is a coequalizer.
2. [Visibility on associahedra](topology.md) gives two proofs for arbitrary
   cut colors. A local adjunction explains contractibility and an explicit
   collapse strengthens it. For the masked sums a left cofinal map to cube
   faces and a simultaneous deformation retraction determine the topology
   of numerical error bands.

These are mathematical arguments under investigation. They have not been
formally verified or externally peer reviewed. Priority is open.

## Check the geometry

Run two more independent checks with the same Python environment.

```sh
python3 experiments/reassociation/collapse.py --through 9
python3 experiments/reassociation/bands.py
```

[The collapse checker](collapse.py) starts with binary trees and removes
brackets to form the face lattice. It computes visibility from ancestor cuts
and propagates intersections and unions from the vertices. It verifies
freeness of every pair in the proposed order on the full lattice for each
pivot, then checks that the matching restricts to every permitted constraint
by comparing visibility sets. A subcomplex retaining both partners or
neither inherits freeness. This avoids repeating the same removals for
equivalent constraints. It also checks the seven-leaf obstruction to lifting.

Through nine leaves there are 495,228 feasible choices of decorations and
constraints in total, starting at two leaves. Omit `--through 9` to stop at
seven leaves (24,396 cases).

[The band checker](bands.py) uses a different calculation. It partitions
each interval into the children of a possible root, counts the resulting
faces by dimension and computes their extremal numerical values using
binary64 addition. This uses monotonicity and independent refinements of
disjoint children. It never calls the visibility rule. For thirteen leaves
it counts 13,648,869 nonempty faces. Restricting to results 1 through 3
leaves 4,021,396 faces of Euler characteristic two. This checks a numerical
consequence of the sphere theorem. Euler characteristic alone cannot
identify the homotopy type.

[Context and open questions](context.md) separates the proposed results
from existing work on summation order, algebraic identities, graph
contraction and associahedral maps.
