# The Rhythm of Kaleidoscope

## On discovering, building and teaching

We might spend a week thinking about Chapter 16 before we write the first
line of Chapter 1.

Suppose we want to specialize an interpreter at compile time. We soon find
ourselves asking how to represent a syntax tree. Can we build one during
compilation? Can we use the same parser at runtime? By the time we reach
the lexer, we have a fairly good reason to care about who owns the source
text.

Our reader may come to the same question by a much shorter route. What
happens to the name of a variable when the lexer finishes reading a line?

**We are free to discover ideas in one order and teach them in another.**

[Our vision](vision.md) describes what we hope to accomplish.
[The Craft of Kaleidoscope](craft.md) describes the qualities we value in
the library and the book. This is how we move between the two as we learn.

## 1. Explore

Begin with a question and a little program that might help us answer it.
Give the question a home in [experiments](../experiments/README.md), even
if we have no intention of writing code just yet.

During exploration, give competing ideas a fair chance. Try a tree of
expressions, an array of nodes and a sequence of instructions. Let each
implementation be simple on its own terms. We can decide what they have
in common once we understand how they differ.

Keep an eye out for surprises. If a compiler eliminates every trace of
an interpreter, check whether we accidentally gave it the answer. Take
away the input and look again.

## 2. Understand

When we think we have learned something, see how little machinery we need
to demonstrate it.

Can we reduce a failed compilation to a single expression? Can we identify
the decision that changed the generated code? What would we expect to see
if our explanation were wrong?

Keep the smallest example that reveals the distinction, the instructions
for reproducing it and the limits of the conclusion. A counterexample to
a promising idea can settle a design question as decisively as a working
implementation.

## 3. Consolidate

Decide what deserves a permanent place in Kaleidoscope.

A useful operation may belong in the library. A surprising failure may
become a regression test. A comparison worth repeating may become a
benchmark. Sometimes the entire contribution is a paragraph explaining
why a simpler design works.

When we bring an idea into the library, give it an interface that makes
sense to someone who has never read the investigation. Check it with the
project toolchain and keep the experiment's special dependencies behind.

Leave a short account with the investigation. What did we learn? Where
can we find it in the project? What remains open?

## 4. Teach

Return to the reader's program. What can they understand now that they
couldn't understand before?

Our [first investigation](../experiments/specialization/README.md) began
with a question from Chapter 16. Could Mojo specialize an interpreter
until the machinery of interpretation disappeared?

We discovered that the same parser could build a program during compilation
and at runtime. Giving each expression a number helped us tell the compiler
where the interpreter was in the program. We also found a case where fusing
two arithmetic operations changed which arm of a conditional ran.

Each discovery belongs to a different moment in the reader's journey.

In Chapter 1, we can follow the name `fib` from a line of source text into
a token. How long can the token borrow those characters?

In Chapter 2, we can give each expression a number. In `fib(x-1)`, how do
we refer to the argument expression? How do we refer to `fib` itself?

In Chapter 3, we can trace `fib(3)`. Which expressions do we evaluate?
Which do we skip? What makes a condition true?

In Chapter 16, we can return to those same expression numbers. Which
of them could the compiler have known before we supplied the 3?

Each explanation should stand on what the reader already knows. A link
to the investigation lets a curious reader take the longer route.

Our [second investigation](../experiments/reassociation/README.md) took
the opposite journey. We asked how to show a reader why parentheses
matter. Five ways to add four numbers gave us a pentagon. Studying
larger examples led us to ask which inputs survive rounding and why
some spaces of computations resemble spheres.

Bring the pentagon back when the reader learns about rewriting. Let the
reader who wants to keep going find the [proof](../experiments/reassociation/topology.md).
The research may need several pages to justify a theorem. The library
may need only a test that two different trees stay different.

Occasionally, the effort of explaining a design will reveal that we can
make it simpler. Go back and change the library. Sometimes a reader's
question will send us all the way back to an experiment.

That is the rhythm we want to cultivate.
