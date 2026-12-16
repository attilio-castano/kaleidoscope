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

We will need to recognize words and numbers, discover the grammatical
structure of expressions, understand the meaning of names, represent
functions, implement recursion and eventually produce instructions that a
processor can execute.

At each step, we will construct a new description of our program.

Some descriptions will be particularly convenient for understanding its
meaning. Others will reveal opportunities for optimization. Still others
will bring us closer to the physical machine.

We want to understand these descriptions and the relationships between them.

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

Early in our journey, we will write an interpreter.

An interpreter takes a program $p$ and an input $x$. For a computation
that returns a value, we write the result as

$$
I(p,x).
$$

Later, we will write a compiler $C$ that translates our program into
another program capable of computing that result. We want

$$
C(p)(x) = I(p,x).
$$

There is a beautiful relationship between these two constructions.

Suppose we know the program $p$ in advance. Can we perform the parts of
the interpreter's work that depend only on $p$, leaving the work that
depends on $x$ for later?

If we can, we have another way to compile a program.

$$
\operatorname{specialize}(I,p)(x) = I(p,x).
$$

This is the idea behind the first Futamura projection.

Mojo's approach to compile-time programming makes it a particularly
interesting language in which to investigate this idea.

Can we write an ordinary interpreter in Mojo and specialize it until the
machinery of interpretation disappears? What properties must our interpreter
have? How does the resulting code compare with the code produced by an
explicitly constructed compiler?

We intend to find out.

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

## 7. A library and a book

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
