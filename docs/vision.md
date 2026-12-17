# Kaleidoscope

## A little language for exploring compilation

**Kaleidoscope is a Mojo library and an accompanying book about the
construction, transformation and meaning of computer programs.**

We are building Kaleidoscope for people who want to understand how
programming languages work, how compilers are built and how mathematical
ideas become executable software.

We will build a small programming language together.

Along the way, we will learn to write Mojo, explore the architecture of
modern compilers, encounter some beautiful ideas from programming language
theory and investigate what it means for a compiler to be correct.

We intend to keep our language small enough that a curious programmer can
understand the whole thing.

We hope to make it interesting enough that an experienced compiler engineer
can still discover something new.

[The Craft of Kaleidoscope](craft.md) describes the qualities we aspire to
in our software and our writing. The [chapter outline](../README.md) maps
out our journey.

## 1. A little program

Consider the following program.

```text
def fib(x)
    if x < 3 then
        1
    else
        fib(x-1) + fib(x-2);

fib(10);
```

A programmer reading this definition might recognize the Fibonacci sequence
and tell us that the answer is 55.

A computer encounters a sequence of characters.

How do we get from one to the other?

The [opening diagram](../index.html) lets us follow this program through
the interpreter. In [Part I](../book/part-i.html), touch the single `+`
in the source. The same mark lights up in 54 places in the computation.
What accounts for the distance between those two numbers?

We will need to recognize words and numbers, discover the grammatical
structure of expressions, understand the meaning of names, represent
functions, implement recursion and eventually produce instructions that a
processor can execute.

At each step, we will construct a new description of our program.

Some descriptions will be particularly convenient for understanding its
meaning. Others will reveal opportunities for optimization. Still others
will bring us closer to the physical machine.

We want to understand these descriptions and the relationships between them.

Three questions will keep recurring. How do we **represent** a computation?
How do we **transform** it? What **survives** the transformation?

## 2. The pleasure of building things

There is a particular pleasure in writing a programming language.

We begin with a handful of definitions. We give names to things, establish
a few rules and discover that we can express computations of considerable
complexity.

Eventually, we write a program in a language that we have invented, give it
to a compiler that we have written and watch a picture emerge on the screen.

We want our readers to experience that pleasure.

Every significant idea in Kaleidoscope should find an expression in working
software. A reader should be able to encounter an idea in the book, find
its implementation in the library, run an experiment and begin making
discoveries of their own.

The distance between understanding an idea and experimenting with it should
be small.

## 3. Learning Mojo

A compiler is a wonderful occasion to learn a programming language.

We encounter strings, collections, recursive data structures, algebraic data
types, memory management, generic programming and the boundaries between
compile time and runtime.

Each gives us a reason to understand a little more of the language in which
we are working.

How should we represent a syntax tree? Who owns its nodes? Can we express
several interpretations of the same expression through a common interface?
What information can we make available to the compiler at compile time?

We will explore Mojo through questions like these.

We want Kaleidoscope to become an example of beautiful, idiomatic Mojo
programming. We expect our understanding of what that means to develop
alongside Mojo itself.

### A modern compiler tutorial

**How does writing a compiler in Mojo change the way we should build it?**

Consider our interpreter. If we knew we would someday try to specialize
it at compile time, would we choose a different representation for a
program? Would we write the evaluator differently?

We want to revisit familiar questions in compiler construction as new
techniques become available. We'll explore how Mojo's compile-time
programming can change the design of an interpreter, how MLIR can preserve
the structure of a computation and how LLVM can optimize the resulting
code. We'll also investigate where formal verification can help us justify
the transformations we make along the way.

Some of what we learn may change how we teach the very first chapters.

### When do we know enough?

Consider the expression `x * x`. Long before we know the value of `x`,
we know that we have a multiplication and that both operands refer to
the same variable.

Can the compiler see what we already know?

In our [first investigation](../experiments/specialization/README.md),
we gave the Mojo compiler a complete syntax tree. The interpreter still
looked up nodes as it ran. Then we made the interpreter's position in the
tree a compile-time parameter. For `x * x`, the generated code came down
to a multiplication and a return.

The tree was the same. What changed was when the compiler could tell
which node the interpreter was visiting.

We want to understand how the way we represent a program affects what
the compiler can discover about it.

## 4. Many descriptions of a computation

Consider a matrix $A$.

```text
transpose(transpose(A))
```

A mathematician recognizes an identity.

$$
(A^{\mathsf T})^{\mathsf T} = A.
$$

A compiler might encounter two transpose operations, a collection of loops,
a sequence of memory accesses or thousands of individual machine instructions.

At which point is the identity easiest to recognize?

The representation we choose for a computation influences what we can
discover about it.

A syntax tree reveals grammatical structure. A control-flow graph reveals
possible paths through a program. A representation of tensor operations
exposes algebraic relationships. Machine instructions reveal details of
execution that were invisible in the original source.

Modern compiler infrastructure gives us the opportunity to work with
several of these representations in a single system.

We will explore this opportunity through MLIR and LLVM.

We are particularly interested in understanding what information a
transformation preserves, what it introduces and what it makes difficult
to recover.

## 5. Two ways to build a compiler

Early in our journey, we will write an interpreter $I$. Given a program
$p$ and an input $x$, it computes an answer $I(p,x)$ whenever the
computation returns a value.

Later, we will write a compiler $C$. Give it the program $p$ alone and
it produces another program, $C(p)$. We can run that program on $x$
to obtain an answer $C(p)(x)$.

Now consider the interpreter itself as a program.

Suppose we know the program $p$ in advance. Can we perform the parts of
the interpreter's work that depend only on $p$, leaving the work that
depends on $x$ for later?

If we can, we obtain a program $I_p$ that takes just the input $x$.

$$
I_p = \operatorname{specialize}(I,p).
$$

This is the idea behind the first Futamura projection. Specializing
an interpreter gives us a second way to compile a program.

Three ways of running a program lead us to a single mathematical question.
Under what assumptions do we have

$$
I(p,x) = C(p)(x) = I_p(x)\,?
$$

Even when all three answers agree, how differently might the computations
arrive at them? Can we predict which parts of the interpreter will
disappear and which will survive in the generated code?

## 6. The meaning of a program

Consider two implementations of the average of two numbers.

```text
def average(x y)
    (x + y) * 0.5;
```

```text
def average_optimized(x y)
    x * 0.5 + y * 0.5;
```

Are they equivalent?

A little algebra gives us an answer over the real numbers. A little
experimentation gives us a surprise over floating-point numbers.

Which mathematical objects do our programs compute with? Which observations
are available to a programmer? What promises has our language made?

These questions belong to the foundations of compiler construction.

We will introduce them throughout the book, beginning with our first
interpreter.

We will compare implementations, construct counterexamples, investigate
mathematical semantics and explore how to establish that a transformation
preserves the meaning of a program.

Eventually, we would like to write a compiler capable of explaining why
some of its transformations are correct.

### Back to Fibonacci

Follow just the additions performed by `fib(5)`.

```text
           +
         /   \
        +     +
       / \   / \
      +   1 1   1
     / \
    1   1
```

Our definition contains a single addition sign. Running it has produced
one of the fourteen ways to add five ones in order. Any of the fourteen
gives five, even in floating-point arithmetic. Every intermediate answer
is a small integer.

Now let a stranger into the tree.

```text
def advance(x)
    if x < x + fib(3) then 7 else 9;
```

Unfold `fib(3)`. Which part of `x + (1 + 1)` can we evaluate before we
know `x`? If we first rearrange it to `(x + 1) + 1`, have we changed
anything else?

Give `x` the value $2^{53}$. In binary64 with ties rounded to even, the
first program returns 7 and the second returns 9. We have changed the
control flow of the program by moving a pair of parentheses.

In Part I this is a question about how to read an expression. In Part II
it becomes a question about optimization. In Part IV we ask what we can
compute in advance. By Part V we want to know exactly when we can justify
the change. Our [investigation of reassociation](../experiments/reassociation/README.md)
begins with one more summand.

## 7. A library, a book and a place to experiment

The library and the book have a common subject and complementary
responsibilities.

The library gives computational form to the ideas we study. Its components
should be useful independently, understandable in isolation and easy to
assemble into new experiments.

The book develops these ideas in an order that makes their discovery
natural. It gives us room to motivate a definition, explore an unsuccessful
approach, explain a design decision and follow a mathematical argument.

A reader should be able to move freely between them.

Someone studying parsing should be able to import our parser. Someone using
our parser should be able to discover how it works. Someone dissatisfied
with its design should have everything they need to write a better one.

We hope that the library will continue to be useful long after a reader
has finished the book.

### How much mathematics does a reader need?

Begin with the curiosity of a programmer. Write a printer, count operations
and evaluate a tree. Notice how often we have written the same recursion.
Can we specify everything the evaluator needs to know by saying what to do
with a leaf and how to combine two answers?

An [optional mathematical interlude](../book/free-algebra.md) can now ask
for the universal property of a syntax tree. State it precisely, construct
the map and give the proof.
Then let the reader find that map in the library. A reader in a hurry to
write their first compiler should be able to continue with the next chapter.

The [investigations](../experiments/README.md) give harder questions room to
develop. The route from moving parentheses to the topology of a space of
programs can be as long as the mathematics requires. Discoveries should
travel back in small, useful forms. A ten-line counterexample may change
what we promise about arithmetic in the first interpreter.

### A playground for executable diagrams

What would it be like to read a mathematics book in which you could run
the diagrams?

We want to give the reader a playground alongside the text. Select a word
and see the characters the lexer borrowed. Select one addition in the
definition of `fib` and see each occasion on which the interpreter used
it. Follow an expression through lowering and find its instructions.

In a diagram of interpretations, change the meaning of multiplication
and watch the same tree produce a number, a derivative or a program.
In a diagram of transformations, try both paths on a concrete input.
If the answers differ, we should be able to point to the first operation
that explains the difference. If they agree, what would a proof for
every input require?

We want the playground to run the library's computations or display
their recorded results with a way to reproduce them. Each experiment
should also be possible from a little program outside the playground.

In [The shape of a sum](../book/passage/README.md) the tree of calls to
`fib(4)` becomes a tree of additions. Bring in one more leaf, move a pair
of parentheses and discover the pentagon. A reader can stop a rotation
halfway through and turn it back. The ordered leaves stay put.

The [five vertices](../experiments/reassociation/README.md#run-the-diagram)
are expressions you can give to the Chapter 3 interpreter. The browser
computes with a small arithmetic model. We check its binary64 examples
against the interpreter and each rounding decision against a second model.

## 8. Keeping Kaleidoscope small

Programming languages have a tendency to grow.

Every interesting feature suggests several more. Every abstraction invites
a generalization. Every implementation presents opportunities for optimization.

We will exercise some restraint.

A feature earns its place in Kaleidoscope when it allows us to understand
something important about programming languages, compilation, mathematics
or Mojo.

We welcome ambitious experiments. We also value the ability to sit down
with a cup of coffee and understand a substantial part of the system in
an afternoon.

The smallness of our language is one of our most valuable resources.

## 9. An invitation

Chris Lattner's [original Kaleidoscope tutorial](https://llvm.org/docs/tutorial/MyFirstLanguageFrontend/)
gave generations of programmers a way to discover LLVM by building a little
language of their own.

We would like to continue that tradition.

We hope that someone will begin this book wondering how a compiler works
and finish it wondering how they might build a better one.

**Our ambition is to make the remarkable ideas behind modern compilers
accessible to anyone curious enough to build one.**
