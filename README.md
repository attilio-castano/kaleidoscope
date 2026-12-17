# Kaleidoscope in Mojo

*One little language. Two ways to compile it. How do we know they agree?*

**[Open the interactive book](index.html)** · [Begin Part I](book/part-i.html) · [The shape of a sum](book/03-interpreter.html#study) · [Begin Part II](book/part-ii.html)

Download or clone the repository, then open `index.html` in a browser. The book works offline with JavaScript enabled. Press play to follow `fib(10)` through the interpreter. The dashed paths lead to the explicit compiler and the planned route through specialization.

Chris Lattner's [LLVM tutorial](https://llvm.org/docs/tutorial/MyFirstLanguageFrontend/) has introduced generations of programmers to compiler construction through a small language called Kaleidoscope.

Since then, [MLIR](https://mlir.llvm.org/) has given us a way to represent computations at multiple levels of abstraction. [Mojo](https://mojolang.org/) brings many of these ideas into a systems programming language with an ambitious approach to compile-time programming.

What would the Kaleidoscope tutorial look like if we wrote it today?

This project is an attempt to find out.

[Our vision](docs/vision.md) · [The Craft of Kaleidoscope](docs/craft.md) · [The Rhythm of Kaleidoscope](docs/rhythm.md)

**[Begin Chapter 1](book/01-lexer.md)** · [The language of Part I](book/language.md) · [Run the interpreter](book/03-interpreter.md)

## Toolchain

Kaleidoscope is a Mojo source library. We target **Mojo 1.3** and use [uv](https://docs.astral.sh/uv/getting-started/installation/) to install the compiler pinned in [uv.lock](uv.lock).

With uv and a C linker installed, run the opening program from the repository root.

```sh
uv sync --locked
uv run --locked mojo run --fp-mode contract=off -I src examples/run.mojo
```

Expect `55.0`. The [development guide](docs/development.md) explains the setup, how to run the tests, inspect generated code and evaluate newer toolchains.

## What we'll build

We'll start with a familiar little program.

```text
def fib(x)
    if x < 3 then
        1
    else
        fib(x-1) + fib(x-2);

fib(10);
```

How do we get from the first character of this program to the answer `55`?

We can write an **interpreter** that reads the structure of each expression and evaluates it. When it reaches `x < 3`, it compares the current value of `x` with 3.

We can write a **compiler** that translates each expression into instructions. When it reaches `x < 3`, it generates a comparison that will run when we call the function.

**Keep that interpreter.** Suppose we give it the definition of `fib` long before we give it the number `10`. How much of its work can we do in advance?

We can ask Mojo to **specialize** the interpreter for this one definition. Mojo can then generate a function that does the work that still depends on `x`. That gives us a second way to compile a program.

We'll explore all three ways to run the same program.

```text
                   Kaleidoscope source
                            │
                       Syntax tree
                            │
               Program with names resolved
                            │
         ┌──────────────────┼──────────────────┐
         ▼                  ▼                  ▼
    Interpreter     Explicit compiler    Specialization
         │                  │                  │
         │                 MLIR          Mojo compiler
         │                  │                  │
         │                 LLVM               LLVM
         │                  │                  │
         │           Native function    Native function
         │                  │                  │
         └──────────────────┼──────────────────┘
                            ▼
                       fib(10) = 55
```

## Part I — Building a language

The first draft of Part I is ready to read and run. In the [opening](book/part-i.html), select the single `+` in the definition of `fib`. How many additions do you see? Change the input to 4 and watch what survives.

[Follow the plus](book/01-lexer.html#plus) from byte 65 through the parser to any of its 54 additions. In Chapter 3, [compare the two squares](book/03-interpreter.html#which-square-broke). Can evaluation respect the tree even when changing the tree changes the answer?

| Chapter | Topic | Guiding question |
| --- | --- | --- |
| 01 | [The Kaleidoscope language and lexer](book/01-lexer.md) | How do we discover words in a sequence of characters? |
| 02 | [Parsing and abstract syntax trees](book/02-parser.md) | How do we represent the structure of a program? |
| 03 | [Writing an interpreter](book/03-interpreter.md) | What does it mean to execute a program? |

In [Chapter 3](book/03-interpreter.html), trace a return to its caller and see how regrouping a sum can change which branch runs. Draw the map of possible computations one rotation at a time in [The shape of a sum](book/03-interpreter.html#study). The [site guide](book/site/README.md) explains how the chapters and figures are built and checked.

We'll explore Mojo's unions, pattern matching, ownership and value semantics as we encounter problems they help solve.

In [Chapter 2](book/02-parser.html#the-universal-property), follow two paths around a commuting square to discover the universal property of a syntax tree. Why do printing a tree, counting its operations and evaluating it have so much in common? The [mathematical notes](book/free-algebra.md) include the proof.

## Part II — Building a compiler

In [the opening of Part II](book/part-ii.html), supply the same input to an interpreter and a compiled function. In [Chapter 4](book/04-mlir.html), leave the input blank and discover how much code we can write. Chapters 5–10 are forthcoming.

```sh
uv run --locked mojo run -I src examples/emit.mojo 'def advance(x) x + (1 + 1);'
```

The [emitter](src/kaleidoscope/mlir.mojo) accepts resolved programs with arithmetic, comparisons and direct calls. Conditionals need control flow. [Run the square](book/04-mlir.html#can-we-make-the-square-commute) or [check the generated instructions](docs/development.md#check-chapter-4).

| Chapter | Topic |
| --- | --- |
| 04 | [Generating MLIR](book/04-mlir.md) |
| 05 | Lowering to LLVM |
| 06 | Optimization and JIT compilation |
| 07 | Structured control flow |
| 08 | User-defined operators |
| 09 | Mutable variables |
| 10 | Object files and debugging |

We use the interpreter to check the compiler’s work. What can a disagreement tell us that a hundred agreements cannot?

We'll return to the conditional we interpreted in Chapter 3 when we learn to compile control flow. This time we have to generate code for both branches while ensuring that only one runs.

By the end of this section, we'll have a working programming language capable of drawing the Mandelbrot set.

## Part III — Preserving structure

Inspired by the [MLIR Toy tutorial](https://mlir.llvm.org/docs/Tutorials/Toy/), we'll extend Kaleidoscope with tensor operations.

Consider the following expression for a matrix `A`.

```text
transpose(transpose(A))
```

As mathematicians, we immediately recognize that this expression simplifies to `A`.

How can we give our compiler the same insight? And how much harder would it be to recognize those two transposes once we've translated them into loops and memory accesses?

| Chapter | Topic |
| --- | --- |
| 11 | Introducing tensors |
| 12 | Designing an MLIR dialect |
| 13 | Algebraic rewrites and shape inference |
| 14 | Lowering to loops and memory |

This part is optional. You can go straight from Part II to Part IV.

## Part IV — Deriving a compiler

Remember our interpreter from Chapter 3?

An interpreter takes a program and its inputs.

$$
I \colon P \times X \longrightarrow Y
$$

What happens if we know the program at compile time, but its inputs only at runtime?

Go back to our opening example. If we know both the definition of `fib` and the argument `10`, we could do all the work at compile time and return `55`.

Now take away the `10`.

We still know the definition of `fib`. Can Mojo use that knowledge to specialize our interpreter so completely that the interpreter itself disappears, leaving behind a native function we can call with any input?

We'll explore a classical idea from programming language theory known as the **first Futamura projection**. Specializing an interpreter with respect to a particular source program gives us a compiled version of that program.

| Chapter | Topic |
| --- | --- |
| 15 | Partial evaluation |
| 16 | Specializing an interpreter with Mojo |
| 17 | Comparing generated code and performance |

We'll check the answers from both compilers against our interpreter. Then we'll compare the code they produce with a handwritten Mojo implementation of the same computation.

We'll inspect the generated IR and assembly, look for traces of the interpreter and measure runtime performance. How close can we get?

## Part V — How do we know we're right?

Consider a seemingly innocent optimization.

```text
def average(x y)
    (x + y) * 0.5;

def average_optimized(x y)
    x * 0.5 + y * 0.5;
```

Are these programs equivalent?

Over the real numbers, certainly. Over floating-point numbers, things get interesting.

Try giving both arguments the largest finite number your floating-point type can represent. What happens to the intermediate sum?

| Chapter | Topic |
| --- | --- |
| 18 | Mathematical semantics and counterexamples |
| 19 | Translation validation |
| 20 | A formally checked optimization pass |

We'll return to the question we started with. What does it mean for our two ways of compiling a program to agree? What can we learn by running them side by side, and what would it take to prove that an optimization preserves the meaning of every program it transforms?

We'll explore how mathematical reasoning can become part of the compiler itself.

## Beyond the book

Our [experiments](experiments/README.md) give us room to explore open questions in any order. In our [first investigation](experiments/specialization/README.md), we gave Mojo the definition of `fib` and left out the `10`. The resulting native function made direct recursive calls. The work of looking up nodes in the syntax tree had disappeared.

Our [second investigation](experiments/reassociation/README.md) starts with five ways to add four numbers. Two give the exact sum. Can we move from one to the other by changing one pair of parentheses at a time, keeping the answer right at every step?

We want to let readers [run the diagrams](docs/vision.md#a-playground-for-executable-diagrams), from the first characters of a program to the comparison of two compilers. Try the [interactive pentagon](experiments/reassociation/README.md#run-the-diagram) with results computed by the Chapter 3 interpreter.

## Acknowledgments

This project draws inspiration from three particularly beautiful ideas in computer science.

- Chris Lattner's [**Kaleidoscope**](https://llvm.org/docs/tutorial/MyFirstLanguageFrontend/) — learning compiler construction by building a language.
- The [**MLIR Toy tutorial**](https://mlir.llvm.org/docs/Tutorials/Toy/) — preserving mathematical structure throughout compilation.
- Yoshihiko Futamura's **partial evaluation of interpreters** — compiling a program by specializing its interpreter.
