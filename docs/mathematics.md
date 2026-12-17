# What may we forget?

[Read the book](../README.md#read-the-book) · [Research notes](../experiments/reassociation/README.md)

Draw a tree with three leaves, `x`, `1`, `1`. There are two places to
put the first addition. If I erase the branches and leave you the leaves
in order, can you still tell me the answer?

The interesting part is how many different questions you can ask by
changing what you mean by *the answer*.

## How many additions?

Two. You didn't need the branches. With three leaves and binary addition
there are always two internal nodes.

Now try printing the expression with all its parentheses. You need the
branches back. Yet the [printer and counter](../examples/interpretations.mojo)
can work side by side in a single walk. At every fork each one takes
the two answers from below and combines them.

This is the **free algebra** in [Chapter 2](../book/02-parser.md#the-universal-property).
For the expression signature, choose a meaning for every constructor in
an algebra $D$ and assign a value in $D$ to each variable in $X$.
There is a unique homomorphism $T(X) \to D$ extending that assignment.
Take a product of algebras to get the two readings at once.

[Read the proof](../book/free-algebra.md#the-theorem) or turn the question
around. If you knew how a tree read in *every* algebra, naturally in the
algebra, [could you recover the tree](../book/free-algebra.md#can-we-recover-the-tree)?

## What number comes back?

Let $x = 2^{53}$. This is an integer we can represent exactly in binary64.
Its next larger neighbour is $x+2$. The exact sum $x+1$ falls halfway
between them, and the ties-to-even rule rounds it back to $x$.

```text
     +                 +
    / \               / \
   x   +             +   1
      / \           / \
     1   1         x   1

     x + 2             x
```

Both evaluations obey the rule at every fork. But if evaluation factored
through the ordered list of leaves, both answers would have to be the same.
[Chapter 3](../book/03-interpreter.md#which-square-broke) puts the two
squares next to each other. Respecting the constructors and respecting
an extra equation such as associativity are different demands.

In [Chapter 4](../book/04-mlir.md#can-we-make-the-square-commute), change
the parentheses **only on the compiler side**. At four, the mistake is
invisible. At $2^{53}$, a single example refutes the proposed rewrite.
The [native replay](development.md#check-chapter-4) also checks each
generated function against its own source. Those agreements are evidence
for particular inputs. A proof of compiler correctness would have to
explain agreement for every input in scope.

## Can I get there without changing the answer?

With four leaves, draw one dot for each grouping. Join two dots when one
rotation changes one grouping into the other. You have drawn the smallest
two-dimensional associahedron.

For the [four positive numbers](../experiments/reassociation/README.md#five-ways-to-add-four-numbers)
in the investigation, label each dot by its rounded answer minus the exact sum.

```text
                0
              /   \
            −4     +4
             |      |
            −4 ──── 0
```

Stand on either zero. Where can you put your foot next? The two trees
agree, yet even the first move forces an error. Keeping just the number
has erased something about the space of allowed rewrites.

## Which ones survived?

The [visibility construction](../experiments/reassociation/visibility.md)
changes the inputs. It uses a family with large cancelling terms and
$k$ distinguished copies of 1. Some units disappear into a rounding step.
Label a tree by the **set of positions** of those that survive.

$$
T \longmapsto V(T) \subseteq \{1,\ldots,k\}
\qquad E(T) = |V(T)|.
$$

Imagine two trees returning 1. In one the first unit survives, in the other
the second. A rotation preserving the answer cannot exchange them. The
harder direction of **Theorem A** says that if the same units survive,
there is always a path preserving the answer.

Here is a second universal property. For this fixed word, any observation
unchanged by every answer-preserving rotation factors **uniquely** through
$V$. The [coequalizer](../experiments/reassociation/visibility.md#a-universal-property)
remembers exactly the connected components. The Boolean lattice appears
because those components can be named by arbitrary subsets of the units.
[Theorem B](../experiments/reassociation/visibility.md#the-quotient-graph)
describes which subsets are neighbours. A single move can even remove
a whole consecutive run of survivors.

## What remains between the vertices?

A partially parenthesized expression represents a face. Require some
leaves to survive and others to disappear in **every** completion.
[Theorem C](../experiments/reassociation/topology.md#theorem-c) shows that
for any decoration of the cuts, the resulting complex is collapsible
whenever it is nonempty. The notes give a root-cut argument for
contractibility and a separate proof of the stronger collapse statement.

For the masking family, the notes then explain how those spaces enter
a left cofinality argument for limits and how one deformation onto a cube respects the
constraints simultaneously. Each coordinate records a choice about one unit.

## How much do we know?

The free algebra and coequalizer are standard constructions. The
investigation gives mathematical arguments for the visibility and
topology results, with [finite checks](../experiments/reassociation/README.md#check-the-geometry)
that can be replayed independently. The proofs have not been formalized.
The numerical realization has [explicit bounds](../experiments/reassociation/visibility.md#from-arithmetic-to-colored-cuts).
We don't know whether the classification is new or how far it extends
beyond this family. [What would be new?](../experiments/reassociation/context.md)
collects related work and open questions.

One question takes us back to the first pentagon. There we needed only
positive inputs. How much of the geometry can we recover without cancellation?
