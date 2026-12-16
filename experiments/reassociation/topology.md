# Visibility on associahedra

[The arithmetic and the graph](visibility.md) · [Investigation](README.md)

A face is a partial decision about how to place parentheses. Suppose
we want one input to survive **every** completion and another to disappear
in every completion. What is the space of decisions left to us?

## Conventions

Fix $n\ge1$ ordered leaves. Color each of the $n-1$ cuts between them open
or masked, in any pattern $\epsilon$. On a binary tree, $V(T)$ consists of
the leaves reached through open cuts alone. All leaves count. Arithmetic
plays no role until we apply the results to a particular pattern.

Use the [planar tree description of the associahedron](https://link.springer.com/article/10.1007/s00013-023-01895-6).
We write $K_n$ for the polytope on $n$ leaves, taking $K_1$ to be a point.
Use nonempty faces ordered by inclusion. A face is a planar rooted tree
without unary internal nodes. Refinement moves *down* the order. Contracting
one internal edge moves up by one dimension. The vertices of a face are
all its binary refinements. Its dimension is the sum of arity minus two
over its internal nodes.

For a face $F$ write

$$
V_-(F)=\bigcap_{T\in\operatorname{Vert}F} V(T),
\qquad V_+(F)=\bigcup_{T\in\operatorname{Vert}F} V(T).
$$

For $A\subseteq B\subseteq[n]$ take the subcomplex $X_\epsilon(A,B)$ of
faces with $A\subseteq V_-(F)$ and $V_+(F)\subseteq B$. Thus $A$ is
required, the complement of $B$ is forbidden and the rest are unrestricted.
This convention keeps a face exactly when **all** its vertices qualify.

### A local rule

An internal node with $m$ children carries the $m-1$ cuts between them.
Each cut occurs at just one node, the lowest common ancestor of the leaves
immediately beside it.

- **Must survive.** If any cut at the node is masked, choosing it as the top
  split hides the whole node. Otherwise take the union of the children's
  lower sets.
- **May survive.** Take the union of the upper sets of children with no
  adjacent masked cut at this node. An adjacent cut must be an ancestor of
  that child in every binary resolution. Conversely one can isolate the
  child by splitting first at its one or two bounding cuts.

In fact both extrema are attained simultaneously for all leaves of the
respective set, by two possibly different vertices. For the maximum,
group together each run of children linked by masked cuts and then combine
the groups at open cuts. Precisely the singleton groups can contribute.
For the minimum, split at a mask first whenever one exists. Recurse in the
children. We make no assumption that every intermediate set is attained.

## Theorem C

**Every nonempty $X_\epsilon(A,B)$ is collapsible.** In particular it
is contractible. We give a categorical proof of contractibility and an
independent sequence of elementary polyhedral collapses.

### Proof of contractibility by root cuts

Induct on the number of leaves. The single leaf is immediate. Let $P$ be
the face poset of the constrained complex and let $\rho:P\to\mathcal R$
record the set of cuts at the root. Give its image $\mathcal R$ the
inclusion order. Refining a face can only remove root cuts.

**The base is contractible.** We exhibit a cut $j$ such that adjoining it
to any feasible root set preserves feasibility.

If a leaf is required, choose a cut immediately adjacent to it. Every cut
at every node containing that leaf is open, by the local rule. If $j$ is
missing, take a valid binary refinement of the child containing the cut.
Restrict it to the intervals on either side of $j$, suppressing unary
nodes. The only lost ancestors straddle $j$, hence contain the required
leaf and are open. A prohibition cannot lose its masking ancestor. Install
the two restricted trees in place of that child, with $j$ at the root.
Every root cut is open, so every binary resolution is valid.

If no leaf is required, choose any masked cut. When it is missing from
the root, split its child there. Both resulting children are concealed,
and incidence with masked cuts is unchanged for every other child.
If there are no masks either, feasibility leaves no prohibitions and any
cut works.

Every nonempty subset of a feasible root set is feasible by grouping
children. Thus $\{j\}$ is feasible. The pointwise comparisons

$$
\mathrm{id}_{\mathcal R}\ \le\ (R\mapsto R\cup\{j\})\
\ge\ \mathrm{const}_{\{j\}}
$$

contract the nerve.

**Exact fibers are products.** Fix $R\in\mathcal R$. Its cuts partition
the leaves into ordered intervals. A child touching a masked root cut
is always concealed. It contains no required leaf by feasibility, and
its subtree is unrestricted. Every other child inherits the original
requirements and prohibitions on its interval by the local rule. If
there are any required leaves, all root cuts are open. Hence the exact
fiber $\rho^{-1}(R)$ is a product of nonempty smaller constrained face
posets. Its nerve is contractible by induction.

**A local adjunction.** Include the exact fiber in the upper fiber

$$
i_R:\rho^{-1}(R)\hookrightarrow\rho^{-1}(\uparrow R).
$$

For $F$ on the right, group consecutive root children across cuts outside
$R$. Within each nonsingleton group put one new node whose children are
the original subtrees. Call this refinement $g_R(F)$. It remains admissible.
Every refinement with root set exactly $R$ must group these very intervals,
possibly refining them further. Thus for $G$ in the exact fiber,

$$
i_R(G)\le F\quad\Longleftrightarrow\quad G\le g_R(F).
$$

This greatest-refinement description also gives monotonicity. Therefore
$i_R\dashv g_R$, with $g_R i_R=\mathrm{id}$ and $i_R g_R\le\mathrm{id}$.
The upper fiber retracts onto the exact fiber. By the upper-fiber version
of [Quillen's Theorem A](https://kerodon.net/tag/02NX), $\rho$ induces a
homotopy equivalence on nerves. The base is contractible and the nerve of
$P$ triangulates the complex. ∎

### Proof by elementary collapses

Use the same choice of $j$, with the same base case. In each face locate
the unique node $N$ carrying $j$. Match faces as follows.

| Position of $N$ | Action |
| --- | --- |
| Binary, below the root | Contract the edge to its parent to get the upper partner. |
| Arity at least three | Group the two children straddling $j$ under a binary node to get the lower partner. |
| Binary root | Leave unmatched. |

These operations are inverse. Refinement always preserves admissibility.
For contraction, if $j$ borders a required leaf, both $N$ and its parent
contain that leaf. All their cuts are open, so flattening preserves both
extrema. If $j$ is masked there are no requirements. The two children
straddling $j$ remain concealed, and all other children of the parent
retain their adjacent cuts. Thus the upper set is unchanged. The
unrestricted case needs no test.

Remove pairs by decreasing dimension of the lower partner, breaking ties
by decreasing depth of its binary $N$. Take a lower face $P$ when its turn
comes. Every competing immediate coface contracts another edge.

- If $N$ remains binary, it remains below the root. That coface was a
  lower partner of greater dimension.
- If an internal child is merged into $N$, the coface was an upper partner.
  Its paired lower face has the same dimension as $P$ but its binary node
  carrying $j$ is one level deeper.

In each case the competitor is already gone. A larger coface would contract
at least one competing edge as well. Thus $P$ is free with its matched
coface. The remaining subcomplex has binary root cut $j$. It is a product
of two smaller nonempty constrained complexes, unrestricted if $j$ is
masked. Apply induction. To perform a collapse in a product, pair the two
faces of the collapse with each face of the other factor in descending
dimension, then collapse the remaining factor. ∎

## A cube of computations

Return to [the corrected word](visibility.md#from-arithmetic-to-colored-cuts).
Only its $k$ unit leaves can ever survive. Identify them with $[k]$.
A nonempty face of the cube is a Boolean interval $[A,B]$, ordered by
inclusion as a set of vertices. Let $\mathcal F$ denote nonempty faces.

$$
\Phi:\mathcal F(K_{3k+1})\longrightarrow\mathcal F([0,1]^k),
\qquad F\longmapsto[V_-(F),V_+(F)].
$$

This is the smallest cube face containing all the vertex labels of $F$.
It preserves inclusion. A single rotation can change several bits, so
an edge can map to a face of dimension greater than one.

**Cofinality.** The inverse image of $\downarrow[A,B]$ is the face poset
of $X_\epsilon(A,B)$ with all non-unit leaves forbidden. Every specification
is feasible by the independent block choices. Theorem C makes these lower
fibers contractible. Thus $\Phi$ is **left cofinal** in the convention of
[Kerodon, Theorem 7.2.3.1](https://kerodon.net/tag/02NY). For any diagram
$D$ on cube faces in an infinity category with the relevant limits,

$$
\lim D \simeq \lim(D\circ\Phi).
$$

See [Cofinality and Limits](https://kerodon.net/tag/02NQ).
Restricting the target to any downward-closed family of faces and the
source to its inverse image leaves these lower fibers unchanged. This
is where the conclusion has content even for spaces with holes.

**Theorem D.** There is one strong deformation retraction onto a cubical
face respecting all these constraints simultaneously.

*Proof.* Fix any binary bracketing joining the $k$ blocks. In the first
block fix the pair $(M,r-k)$ together. Leave each of the resulting triples
unresolved. This determines an actual face $C=K_3^k$ of the associahedron.
Each factor has endpoints returning zero and one. The local rule identifies
$\mathcal F(C)$ with the cube face poset, giving a section $s$ of $\Phi$.

On barycentric subdivisions the map $|s||\Phi|$ fixes $C$ pointwise.
Both it and the identity carry each face $F$ into the contractible subcomplex
$X_\epsilon(V_-(F),V_+(F))$. These subcomplexes are nested under inclusion.
Keep the homotopy fixed on $C$ and extend over the remaining cells by
increasing dimension. On the boundary of $F\times[0,1]$ the homotopy already
lands in the indicated subcomplex by nesting. Contractibility extends it
over the prism. Every constraint containing $F$ contains this entire
subcomplex. Thus the same homotopy works for every constraint and every
union of them. ∎

### What this does and does not lift

The retraction concerns whole constraint complexes. It does not give a lift
of each prescribed inclusion of cube faces starting from each computation.
For $k=2$ write the leaves as $a,b,c,d,e,f,g$ in order. The masked cuts
follow $a,b,e$. Consider

$$
a(b(c(d((ef)g)))).
$$

Its label is empty. Exposing $d$ in some refinement of a coface requires
merging the two leading masked nodes down through the split after $c$.
The local upper-set rule then also permits $g$ to survive, even if the
split after $e$ has been merged into its parent. Of the 32 cofaces including
the vertex, 24 have empty upper set and eight have both units possible.
None maps to $[\varnothing,\{1\}]$. In particular $\Phi$ need not be an
opfibration. And the local right adjoint in the proof concerned $\rho$,
a different map.

## Error bands

Let $Y_{a,b}$ consist of faces **all** of whose vertices return answers in
the integer interval $[a,b]$, where $0\le a\le b\le k$. Attainment of the
two extrema gives precisely the condition

$$
a\le |V_-(F)|\le |V_+(F)|\le b.
$$

Theorem D retracts these spaces simultaneously onto the corresponding
cubical subcomplexes. The usual triangulation of a cube by chains of
subsets restricts to the order complex

$$
Y_{a,b}\simeq\Delta\{S\subseteq[k]:a\le |S|\le b\}.
$$

Indeed a chain lies in the cube face spanned by its minimum and maximum.
If either extreme rank $0$ or $k$ is present, the poset has a least or
greatest element. Otherwise the complex is a wedge of $(b-a)$-spheres,
one for each permutation of $k$ letters whose descent set is exactly
$\{a,\ldots,b\}$. This last step is classical [rank selection, Wachs,
Theorem 3.4.1 and Example 3.4.3](https://users.math.msu.edu/users/magyarp/Math880/Wachs-Poset-Topology.pdf#page=62).
In particular the proper part of the Boolean lattice triangulates the
boundary of a simplex, so $Y_{1,k-1}\simeq S^{k-2}$.

For $k=4$, $r=2$, thirteen summands suffice.

| Allowed results | Homotopy type | Euler characteristic |
| --- | --- | ---: |
| 2 | Six points | 6 |
| 2, 3 | Wedge of three circles | −2 |
| 1, 2, 3 | Two-sphere | 2 |
| 0 through 4 | Point | 1 |

These are subcomplexes defined by vertex tests. We have not assigned a
linearly interpolated floating-point answer to each point of the polytope.
