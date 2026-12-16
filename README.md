# Kaleidoscope in Mojo

*One little language. Two ways to compile it. How do we know they agree?*

Chris Lattner's [LLVM tutorial](https://llvm.org/docs/tutorial/MyFirstLanguageFrontend/) has introduced generations of programmers to compiler construction through a small language called Kaleidoscope.

Since then, [MLIR](https://mlir.llvm.org/) has given us a way to represent computations at multiple levels of abstraction. [Mojo](https://mojolang.org/) brings many of these ideas into a systems programming language with an ambitious approach to compile-time programming.

What would the Kaleidoscope tutorial look like if we wrote it today?

This project is an attempt to find out.

[Our vision](docs/vision.md) · [The Craft of Kaleidoscope](docs/craft.md) · [The Rhythm of Kaleidoscope](docs/rhythm.md)

## Toolchain

Kaleidoscope is a Mojo source library. We target **Mojo 1.3** and use [uv](https://docs.astral.sh/uv/getting-started/installation/) to install the compiler pinned in [uv.lock](uv.lock).

With uv and a C linker installed, run the import test from the repository root.

```sh
uv sync --locked
uv run --locked mojo run -I src tests/test_import.mojo
```

Expect one passing test. The [development guide](docs/development.md) explains the setup, how to inspect generated code and how we evaluate newer toolchains.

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

We'll build everything we need to execute it, from the first character of source code to native machine instructions.

Along the way, we'll write a small interpreter so we can experiment with our language before our compiler works.

**Keep that interpreter. Later we'll try to turn it into our second compiler.**

## Part I — Building a language

We'll learn how to represent programs and give them meaning.

| Chapter | Topic |
| --- | --- |
| 01 | The Kaleidoscope language and lexer |
| 02 | Parsing and abstract syntax trees |
| 03 | Writing an interpreter |

We'll explore Mojo's unions, pattern matching, ownership and value semantics as we encounter problems they help solve.

## Part II — Building a compiler

We'll follow the spirit of the original LLVM tutorial while introducing MLIR as an intermediate layer.

| Chapter | Topic |
| --- | --- |
| 04 | Generating MLIR |
| 05 | Lowering to LLVM |
| 06 | Optimization and JIT compilation |
| 07 | Structured control flow |
| 08 | User-defined operators |
| 09 | Mutable variables |
| 10 | Object files and debugging |

As soon as our compiler can run a program, we'll have a way to check its work. We can run the same program through our interpreter and compare the results.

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

We'll compare three implementations of the same computation.

- Handwritten Mojo.
- Explicit compilation through MLIR.
- Compilation through interpreter specialization.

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

Our [experiments](experiments/README.md) give us room to explore open questions in any order. Our first proposal returns to Fibonacci and asks [how much of the interpreter Mojo can eliminate](experiments/specialization/README.md) when we leave the input unknown.

## Acknowledgments

This project draws inspiration from three particularly beautiful ideas in computer science.

- Chris Lattner's [**Kaleidoscope**](https://llvm.org/docs/tutorial/MyFirstLanguageFrontend/) — learning compiler construction by building a language.
- The [**MLIR Toy tutorial**](https://mlir.llvm.org/docs/Tutorials/Toy/) — preserving mathematical structure throughout compilation.
- Yoshihiko Futamura's **partial evaluation of interpreters** — compiling a program by specializing its interpreter.
