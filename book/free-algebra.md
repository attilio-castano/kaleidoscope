# The universal property of a syntax tree

*Mathematical notes for [Chapter 2](02-parser.md#the-universal-property).*

Can we print an expression and count its operations in one walk? Try the
[two readings](../examples/interpretations.mojo) of a small tree.

```sh
uv run --locked mojo run -I src examples/interpretations.mojo
uv run --locked mojo run -I src examples/interpretations.mojo 'x * (x + 1);'
```

```text
((x * x) + 1.0)
operations: 2

(x * (x + 1.0))
operations: 2
```

The printer can tell the trees apart. The counter has forgotten both
the placement of the parentheses and the names of the operations.

Here is their common rule at a binary node.

```mojo
var a = read_tree(p, left)
var b = read_tree(p, right)
return Reading(
    String("(", a.spelling, " ", op, " ", b.spelling, ")"),
    1 + a.operations + b.operations,
)
```

Why should combining the two computations be this easy?

## What we must supply

Keep just numbers, variables and binary operations. Forget source positions,
node numbers and the spelling of literals. Regard two occurrences of `x`
as leaves bearing the same name. A tree may have arbitrarily many nodes,
but every tree is finite.

Fix a signature $\Sigma$ consisting of a constant symbol for each literal
value we allow and a binary operation symbol for each operator. A
$\Sigma$-algebra is a set $D$ with a distinguished element $c_D$ for each
constant and a function $\star_D:D^2\to D$ for each binary symbol $\star$.
At this point we impose **no equations** on those operations. Even the
symbol `+` has no predetermined meaning.

Let $X$ be a set of variable names. Let $T(X)$ be the trees we can make
from those names and this signature. It is itself an algebra. Its
operations join two trees by putting a new node above them.

Choose any algebra $D$ and a function $v:X\to U(D)$ assigning a value
to each name. Here $U$ forgets the operations. We seek a function $h$
on trees extending $v$ and respecting the operations. For each binary
symbol we want this square to commute.

```text
                join with ★
 T(X) × T(X) ─────────────────► T(X)
      │                           │
    h × h                         h
      │                           │
      ▼                           ▼
    D × D ──────────────────────► D
                   ★ in D
```

Read the two paths aloud. We may join the trees and interpret the result,
or interpret the two children and combine their answers. For the counter
the bottom arrow sends $(a,b)$ to $1+a+b$ for *every* operator.

## The theorem

Restriction along the inclusion of names as leaves gives a natural bijection

$$
\operatorname{Hom}_{\mathrm{Alg}_\Sigma}(T(X),D)
\cong
\operatorname{Hom}_{\mathrm{Set}}(X,U(D)).
$$

We say that $T(X)$ is the **free algebra** on $X$.

*Existence.* Define $h$ on a name by $v$, on a constant by $c_D$, and
on a binary tree by applying the bottom arrow to the answers on the two
children. Each child has fewer nodes. This defines $h$ everywhere and
makes every required square commute.

*Uniqueness.* Any two extensions agree on leaves. If they agree on two
children, commutativity forces them to agree on their parent. Induction
on tree size finishes the proof.

*Naturality.* Rename the variables before interpreting or change the
assignment by the same renaming. The two maps agree on generators. So do
the maps obtained by applying an algebra homomorphism to the answer or
by applying it to the assignment first and interpreting in the new algebra.
In each case uniqueness gives the equality on all trees.

Our Mojo function takes values in the product of the printing and counting
algebras. The projections preserve all operations. Projecting the paired
answer therefore gives exactly what either walk would have computed alone.

The theorem describes mathematical trees. Our finite machine has limits on
stack space and integer size. The spelling in the example is for inspection.
We make no promise that every printed floating-point value is a literal
in the language.

## Can we recover the tree?

Suppose instead someone hands us, for every algebra $D$, a way to compute
an answer given values for $X$. Suppose further that the answers commute
with **every** homomorphism. What expression did they give us?

Run their computation in $T(X)$ itself. Give each name the one-leaf tree
bearing that name. The answer is a tree $t$. Now take the unique homomorphism
$h:T(X)\to D$ determined by any assignment. Naturality says that applying
$h$ to $t$ gives exactly the answer we would have obtained directly in $D$.

With the usual universe convention this is Yoneda in the form

$$
U(T(X))\cong\operatorname{Nat}(U^X,U).
$$

Our [generic polynomial experiment](../experiments/specialization/algebra/README.md)
makes this idea tangible. A generic Mojo function still needs an argument
for naturality. A trait tells us which operations are available. It does
not prove that the function commutes with all homomorphisms.

## What can we forget?

Take a single binary operation and just the generators. Now demand
associativity. Forgetting all parentheses sends a tree to a nonempty word.
Every interpretation into a semigroup factors uniquely through this map.
Any bracketing gives the same answer, and that answer is forced by the
values on letters.

Which part of this argument fails for floating-point addition? Try the
[five trees on four letters](../experiments/reassociation/README.md).
In the last section of [The shape of a sum](passage/README.md), run the
interpretation square for two different trees. Which paths still agree?

The distinction between building a tree and identifying trees by equations
will matter when we start optimizing programs.

There is another boundary to this picture. Imagine a rule for `if` that
receives three **already computed numbers**. How could it skip a computation
that never returns? Consider what else we might put in $D$ before we
interpret our first conditional.

[Next · Writing an interpreter](03-interpreter.md)
