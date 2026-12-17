# Kaleidoscope in Mojo

*One little language. Two ways to compile it. How do we know they agree?*

[Read the book](#read-the-book) · [Run the language](#toolchain) · [Explore the mathematics](#the-shape-of-a-sum) · [See the roadmap](docs/roadmap.md)

```text
def fib(x)
    if x < 3 then
        1
    else
        fib(x-1) + fib(x-2);

fib(10);
```

There’s one `+` in this program. **How many additions does it perform?**

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/images/follow-the-plus.png">
  <img src="docs/images/follow-the-plus.gif" width="1024" alt="The plus at byte 65 becomes one token, then node 12 of the syntax tree. Computing fib(10) visits that node 54 times.">
</picture>

Now change the last line to `fib(4);`. Which two blue crosses would you keep?

## Read the book

Kaleidoscope is an interactive book about building a programming language
in Mojo. The [library](src/kaleidoscope/) is the one we write in the chapters.

**To play with the figures**, download the repository with **Code → Download ZIP**
or clone it. Unpack it and open `index.html` in your browser. Select the blue
`+` in the program, then slide from 10 to 4. The book works offline with
JavaScript enabled. Reading it requires no toolchain.

**To read here on GitHub**, start with the first question.

| Chapter | In the book | In Mojo |
| --- | --- | --- |
| I · 01 | [Where does a word end?](book/01-lexer.md) | [Lexer](src/kaleidoscope/syntax/lexer.mojo) |
| I · 02 | [Where does the multiplication belong?](book/02-parser.md) | [Parser](src/kaleidoscope/syntax/parser.mojo) |
| I · 03 | [Which expressions run?](book/03-interpreter.md) | [Resolution](src/kaleidoscope/resolution.mojo) and [interpretation](src/kaleidoscope/interpreter.mojo) |
| II · 04 | [What can we do without knowing x?](book/04-mlir.md) | [MLIR emitter](src/kaleidoscope/mlir.mojo) |

## Toolchain

With [uv](https://docs.astral.sh/uv/getting-started/installation/) and a C linker,
run the opening program from the repository root. The lockfile selects Mojo 1.3.0rc1.

```sh
uv sync --locked
uv run --locked mojo run --fp-mode contract=off -I src examples/run.mojo
```

You should see `55.0`. Now take the input away. Can we still write instructions
for a function whose argument we haven’t seen?

```sh
uv run --locked mojo run -I src examples/emit.mojo 'def advance(x) x + (1 + 1);'
```

Look for two `arith.addf` instructions. Chapter 4 emits MLIR for arithmetic,
comparisons and direct calls. Fibonacci still needs control flow.
[Checking and executing the MLIR](docs/development.md#check-chapter-4) takes
two additional tools.

[Language reference](book/language.md) · [Examples](examples/) · [Development and tests](docs/development.md)

## The shape of a sum

Suppose a compiler changes `x + (1 + 1)` into `(x + 1) + 1`. Try it at four.
Then try it at the integer 2⁵³.

| Input | `x + (1 + 1)` | `(x + 1) + 1` |
| ---: | ---: | ---: |
| 4 | 6 | 6 |
| 9,007,199,254,740,992 | 9,007,199,254,740,994 | 9,007,199,254,740,992 |

[Find the missing ones](book/03-interpreter.md#where-did-the-one-go).
With four summands, the possible groupings form a pentagon. Can two corners
give the exact answer even though **every path** between them gets it wrong
somewhere along the way?

[Explore the pentagon](experiments/reassociation/README.md) · [From free algebras to the associahedron](docs/mathematics.md)

## Two ways to compile

One route writes instructions explicitly. The other starts with the interpreter
we already have. Give it a fixed program and leave its input unknown. Can Mojo
specialize away the work of walking the tree?

Our [first experiment](experiments/specialization/README.md) produced a native
Fibonacci function with direct recursive calls. The [five-part roadmap](docs/roadmap.md)
brings these routes together and asks what it would take to prove they agree.

The project grew out of Chris Lattner’s [Kaleidoscope tutorial](https://llvm.org/docs/tutorial/MyFirstLanguageFrontend/),
the [MLIR Toy tutorial](https://mlir.llvm.org/docs/Tutorials/Toy/) and Yoshihiko
Futamura’s work on partial evaluation.

[Contribute](CONTRIBUTING.md) · [Our vision](docs/vision.md) · [The craft of Kaleidoscope](docs/craft.md) · [The rhythm of the book](docs/rhythm.md)
