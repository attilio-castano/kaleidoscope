# A finite definition, an unbounded computation

What does it mean to compile a recursive function before we know how many
times it will call itself?

Suppose the parser has finished. Number the nodes of the program from
$0$ through $n-1$. Number the functions separately. Write $r(f)$ for the
node that starts the body of function $f$.

Give each node $i$ a name $S_i$. The three nodes of `x*x` give us three
equations.

$$
S_0(x) = x,\qquad S_1(x) = x,\qquad S_2(x) = S_0(x) \times S_1(x).
$$

In a call to $f$ with argument node $a$, the equation for the call is

$$
S_i(x) = S_{r(f)}(S_a(x)).
$$

We can write this equation even when we are in the middle of writing the
definition of $f$. The name on the right already exists. This is the whole
reason that recursion through names is easier than recursion by substitution.

## What do these equations mean?

Consider `def f(x) f(x);`. The equation $f(x)=f(x)$ admits every function
as a solution. We want the one that never returns a value.

[Specialize.lean](Specialize.lean) gives two descriptions of
what it means to return a value. It uses a type $V$ of values, an operation
for each binary operator and a function that decides truth. They are total,
pure and shared between the two descriptions.

* **Source.** A proof of `Eval p i x y` is a finite tree justifying the
  answer $y$. For a call, first obtain a value for the argument, then obtain
  a value for the callee on that argument. For a conditional, only the
  selected arm needs a proof.
* **Residual functions.** `specialize p i` looks up node $i$ and returns a
  function body. The body receives `go`, the way to invoke another body,
  and the input $x$. `run` connects these bodies up to depth $d$. At depth
  zero every request returns `none`. A deeper run may discover an answer.

Depth here counts nested visits to nodes, including those inside one
expression. Two children share the same depth allowance. For the square,
a depth of one suffices for the leaves, two for the root. Depth is a way
to define the meaning of recursive equations. The compiled Mojo code has
no such counter.

## Why they agree

The `correctness` theorem holds for every well-indexed graph, node and
pair of input and output values.

$$
\operatorname{Eval}(p,i,x,y)
\iff
\exists d,\ \operatorname{run}(\operatorname{specialize}(p),d,i,x)
= \operatorname{some}(y).
$$

**Soundness.** Induct on $d$. Depth zero cannot produce an answer. At the
next depth, inspect the node. If it is a call, the two successful requests
at the previous depth supply the two premises of the source rule for calls.
The other nodes follow their own rules.

**Completeness.** Induct on the finite source derivation. Prove a little
more than we need. Every sufficiently deep run gives the answer. For a
call, the two subderivations give bounds $u$ and $v$. Choose
$1+\max(u,v)$. Both requests now have enough depth, including the one
whose input comes from the other request. The same reasoning works for
a binary expression and a conditional.

Consequently the self-call above cannot acquire a spurious answer. A
finite derivation would contain a strictly smaller derivation of the same
judgment.

## Where the model meets the experiment

| Model | [Mojo](engine.mojo) |
| --- | --- |
| Finite node table and roots | Owned lists in a successfully parsed `Program` |
| `Eval` rules | Cases of `_eval` with a runtime cursor |
| One body per node | `_eval` instantiated with a static cursor |
| `go` at a known destination | `follow` with an edge parameter and a runtime argument |

There is a gap between the columns. The theorem starts at a resolved
graph and assumes valid indices. Mojo uses integers, an absent-edge
sentinel and a compiler that may inline or duplicate functions. We have
no verified translation between the columns. In particular the theorem
doesn't establish parsing, floating-point code generation, termination of
Mojo elaboration, stack safety or the speed of the resulting program.

The shared arithmetic assumption matters. If one implementation rounds a
product before an addition while the other fuses the pair, they may
implement different operations. [An input that exposes the difference](straight/README.md#a-difference-that-changes-the-answer)
gives us a way to test that assumption.

## Check the proof

With Lean 4.33.1 already installed, run from the repository root. This
optional check uses only Lean's core library.

```sh
lean +leanprover/lean4:v4.33.1 experiments/specialization/Specialize.lean
```

The check should finish silently. Asking Lean to print the axioms of
`Kaleidoscope.correctness` reported `propext` and `Quot.sound`.
