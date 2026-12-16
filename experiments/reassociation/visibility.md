# What can a reassociation forget?

[Start with four numbers](README.md) · [The constrained spaces](topology.md)

For a fixed input word there are three questions. Do two trees give the
same sum in exact arithmetic? Do they give the same **rounded** answer?
Can we move between them by rotations that preserve that answer at every
step? The [pentagon](README.md#five-ways-to-add-four-numbers) separates
all three questions. Here we compute the obstruction to the last one for a
family of arbitrary size in an abstract model, with an explicit binary64
realization over a bounded range.

## From arithmetic to colored cuts

Let $k\ge 2$, $0<r<k$ be integers. Read this word from left to right.

$$
w_{k,r}=(M,r-k,-M,1,\underbrace{M,-M,1,\ldots,M,-M,1}_{k-1\text{ triples}}).
$$

Its exact sum is $r$. Label the $k$ unit leaves by $1,\ldots,k$. For
binary64 take $M=2^{110}$ and $k\le 2^{53}$. Each addition rounds separately
to nearest, ties to even. Every integer in $[-k,k]$ is exact. Even on the
closer side of either mask the spacing is $2^{57}$, so adding any of these
integers to $\pm M$ returns that mask. These inequalities are all we use
from the format. No overflow, exceptions or signed zero distinctions enter
the argument.

Record at each cut the coefficient of $M$ in the prefix ending there.
Include both outer boundaries. Call a cut with coefficient zero **open**
and a cut with coefficient one **masked**.

```text
       M   r−k   −M    1     M    −M    1
    0     1    1    0     0     1    0     0
```

Every node splits an interval at one cut. A leaf is **visible** if every
split from the root down to it is open. Equivalently, start with singleton
leaf sets. Combine by union at an open split and return the empty set at
a masked split. Write $V(T)$ for the result.

Only unit leaves can be visible. Any cut adjacent to a leaf is carried by
an ancestor of that leaf. Every other leaf has a masked neighbor, including
the correction $r-k$.

**Arithmetic lemma.** The computed answer is $E(T)=|V(T)|$.

*Proof.* An interval's net mask coefficient is the difference of its
boundary labels. Induct on interval length, keeping three assertions.

1. Unequal boundaries give the corresponding signed mask. At a split,
   exactly one child carries that mask and the other carries a small integer.
2. Equal boundaries give a sum of a subset of the small leaves in the
   interval. A split of opposite color to the boundaries cancels the two
   masks to zero. A split of the same color adds two disjoint subset sums
   exactly. Every such sum lies in $[-k,k]$.
3. When both boundaries are open, the subset can be taken to be exactly
   the visible leaves of the subtree. An open split takes the union, a
   masked split cancels to zero, and a singleton with open boundaries is
   a unit leaf.

The singleton cases start the induction. Apply the last assertion at
the root. The two equal-boundary cases matter. An interval between two
masked cuts can contain the correction, so the visibility rule need not
describe its numerical value. ∎

## Rotations and a complete invariant

Write $K_n$ for the associahedron with $n$ ordered leaves and $G$ for its
rotation graph. Keep the leaf order fixed. A rotation has the form
$((P Q)R)\to(P(Q R))$. Let $X,Y,Z$ be the visible sets of the three
subtrees. The two cuts occur in their original left-to-right order.

| First cut | Second cut | Before | After |
| --- | --- | --- | --- |
| Open | Open | $X\cup Y\cup Z$ | $X\cup Y\cup Z$ |
| Open | Masked | $\varnothing$ | $X$ |
| Masked | Open | $Z$ | $\varnothing$ |
| Masked | Masked | $\varnothing$ | $\varnothing$ |

Outside the rotated interval a masked ancestor hides everything inside.
Otherwise we add the same disjoint set on both sides. Thus adjacent
visible sets are comparable by inclusion. Equality of their cardinalities
forces equality of the sets.

**Theorem A.** For the word $w_{k,r}$ the components of the induced graph
of trees returning $j$ are canonically indexed by the $j$-element subsets
of $[k]$.

*Proof.* The rotation table gives necessity. For sufficiency we can allow
any coloring of cuts and count all leaves as potentially visible.

First consider a tree with no visible leaves. If its root is open, both
children are invisible. By induction, promote a masked split to the root
of the left child, then rotate it above the open root. The output remains
empty. Once the root is masked we may rotate arbitrarily below it. To
change to another masked root, arrange that split at the root of the
appropriate child and rotate. Here we use ordinary connectivity of binary
trees under rotations, which follows by rotating each to a right comb.
Thus every nonempty interval admitting a completely invisible tree has a
connected space of such trees.

For a general visible set, stop at the first masked node on each path.
The resulting ordered factors are visible singleton leaves and invisible
trees connected by open splits. Reassociate these open splits freely to
group each maximal run of invisible factors. Within each run use the
preceding paragraph to obtain a fixed representative. The intervals of
these runs are determined by the visible leaves alone. Pick a fixed
bracketing of the resulting factors. This joins all trees with the same
visible set.

Finally, combine $M$ and the correction first and treat them as one
entry. Choosing the bracketing of each triple independently realizes
every subset. ∎

For $j=r=\lfloor k/2\rfloor$ there are $\binom{k}{r}$ components of exact
answers, asymptotic to $2^k\sqrt{2/(\pi k)}$. This asymptotic is in the
decorated tree model, or with suitably growing precision and exponent range.

## A universal property

The arithmetic lemma gives a factorization in sets

$$
\operatorname{Vert}(G)\xrightarrow{\ V\ }\mathcal P([k])
\xrightarrow{\ S\mapsto |S|\ }\{0,\ldots,k\}.
$$

The composite is $E$. Why keep the intermediate object when the last map
already gives the number the program returns?

Let $H$ retain all the vertices of $G$ and only rotations preserving $E$.
Take either orientation on each undirected edge. In sets we now have a
coequalizer

$$
\operatorname{Edges}(H)
\overset{s}{\underset{t}{\rightrightarrows}}
\operatorname{Vert}(G)
\xrightarrow{\ V\ }\mathcal P([k]).
$$

Here $s$ and $t$ take the source and target of an edge. A map into any
set that agrees at both ends of every edge of $H$ is constant on components.
Theorem A identifies these with the fibers of the surjection $V$, so
the induced map out of the power set exists and is unique. The coequalizer
is familiar. Identifying its elements by the input positions that survive
is the content of the theorem.

For instance, “did the first unit survive?” factors through $V$ but cannot
factor through $E$ alone. The sets $\{1\}$ and $\{2\}$ give different
answers. Compare the [free algebra](../../book/free-algebra.md#what-can-we-forget).
There we impose an equation on all words in every context. Here the
relations are particular rotations of one word, tested at its root. We
have made no claim that they hold after substituting new inputs.

## The quotient graph

Contract each component of $H$ in $G$, dropping loops and repeated edges.
This is the construction called a [contracted solution graph](https://drops.dagstuhl.de/storage/00lipics/lipics-vol058-mfcs2016/LIPIcs.MFCS.2016.20/LIPIcs.MFCS.2016.20.pdf)
by Bonsma and Paulusma in Section 2.

**Theorem B.** Two distinct sets are adjacent precisely when one is obtained
from the other by deleting one nonempty consecutive run in the **ordered
list of survivors**. For example, one step can delete $3,4$ from
$\{1,3,4,7,9\}$ but cannot delete just $3,7$.

*Proof.* The table changes visibility by one subtree. Its leaves are
consecutive in the word, proving necessity. For the converse let the run
begin at unit $i$ and end at unit $j$. Form a subtree $C$ beginning with
unit $i$, followed by the blocks through $j$ bracketed to realize exactly
the other desired survivors in the run. Combine them at open boundaries.
Use the two masks of block $i$ to rotate

$$
((M\,\,{-M})\,C)\longrightarrow(M\,({-M}\,C)).
$$

For block one use the corrected first entry as above. The surrounding
complete blocks realize their requested bits independently, joined at
open cuts. The rotation hides exactly the run. ∎

A list of length $s$ has $\binom{s+1}{2}$ runs. Counting from the larger
endpoint gives $k(k+3)2^{k-3}$ edges. The cube graph is a spanning subgraph.
Orient all edges toward larger answers. Reachability recovers inclusion,
since every single-bit addition is present and every edge increases the set.

For $0<j<k$, allowing results $j$ and $j+1$ connects all trees returning
$j$. Exchange one survivor at a time by adding the new one before deleting
the old one. Theorem A lets us move between representatives inside each
component. Distinct components at level $j$ therefore have minimum possible
peak deviation **one** from that level, since all outputs are integers.

What happens when we fill in the higher-dimensional faces? The next
[proof](topology.md) works for arbitrary decorations before returning to
the arithmetic.
