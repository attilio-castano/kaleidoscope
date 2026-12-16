# How much of an interpreter can Mojo eliminate?

**Status — Proposed.** No experiments have been run.

[All investigations](../README.md) · [Chapter outline](../../README.md)

Consider our first program again.

```text
def fib(x)
    if x < 3 then
        1
    else
        fib(x-1) + fib(x-2);
```

We have left out the call to `fib(10)`. We want to give Mojo the definition
of `fib` during compilation and supply the argument only after the executable
has been built.

Can we get a native function that still knows how to compute Fibonacci
numbers even after the machinery for interpreting Kaleidoscope has
disappeared?

## Hypothesis

For a suitable finite representation of a Kaleidoscope program, Mojo can
specialize an evaluator with respect to the program while leaving its
inputs unknown. For small arithmetic programs, the resulting code may be
as simple as handwritten Mojo.

The [first Futamura projection](../../docs/vision.md#5-two-ways-to-build-a-compiler)
suggests a way to state the goal. Given an interpreter $I$ and a program
$p$, we want a specialized function $I_p$ such that, for every input $x$
in the domain of a pure, terminating program,

$$
I_p(x) = I(p,x).
$$

That equation leaves a great deal of freedom. A function that keeps a copy
of the program and calls the interpreter on every invocation could satisfy
it. We also want to know **what work remains at runtime**.

## How much help does the compiler need?

Start with the ordinary interpreter. What happens if we make the program
a compile-time parameter and leave the evaluator's logic alone?

If the generated code still decodes instructions, try making the stages
explicit. For example, a `comptime for` loop could visit a fixed sequence of
instructions while ordinary Mojo expressions compute with runtime values.
We could then replace selected operations with inline MLIR and inspect
what changes.

Keep track of which decisions Mojo makes on its own and which decisions
we encode in the evaluator. If we end up writing a separate code generator,
we should be able to point to the step where that happened.

## Proposed experiments

| Program or change | What to look for |
| --- | --- |
| `square(x) = x * x` | Does a runtime input reach a multiplication without an instruction dispatch loop? |
| `x * x + 2 * x + 1` | Do intermediate values still pass through an array or an interpreter stack? |
| Supply `square` as source text | Can the same lexer and parser run during compilation and at runtime? Can malformed source produce a useful diagnostic in both cases? |
| A conditional with a runtime predicate | Can we change the selected branch by changing only the input? Can we observe whether the other branch ran? |
| `fib(x)` | Does compilation finish with a finite function body that handles different runtime inputs? |
| Replace one arithmetic operation with inline MLIR | What changes in the generated IR and assembly relative to ordinary Mojo arithmetic? |

Fibonacci poses a particular challenge. The definition is finite, but
the number of calls depends on the input. A recursive call could reuse
the same specialization if its program and function identity stay fixed
while its argument changes. Can we preserve that distinction through
Mojo's elaboration of the evaluator?

## What would count as evidence?

Build each candidate once and supply several inputs to the same executable.
Keep the source program, numeric semantics, target and optimization settings
fixed across comparisons. Use handwritten Mojo and the ordinary interpreter
as baselines. Add the explicit MLIR compiler when it becomes available.

Examine three questions separately.

1. **Do the answers agree?** Compare against known results and the
   interpreter. For example, check `fib(1)`, `fib(3)` and `fib(10)` against
   1, 2 and 55. Preserve any counterexample. Agreement on these inputs
   leaves the general equivalence question open.
2. **What survived specialization?** Follow the computation through IR
   and optimized assembly, including any functions it calls. Look for
   instruction decoding, syntax tree traversal, temporary storage and
   allocation. A runtime branch on the input may be part of the program
   itself.
3. **What did it cost?** Measure compilation time, generated code size
   and execution time separately. Increase the size of the source program
   independently of the runtime input.

Record the exact Mojo build and the [reproduction details](../README.md#make-a-result-reproducible)
with any future results.

## What might change in the book?

The investigation could influence how Chapters 1–3 handle source ownership,
syntax trees and evaluation. Chapters 15–17 could return to those choices
and show which ones mattered for specialization.

For now, the representation of the program and the amount of explicit
staging it requires are open questions.
