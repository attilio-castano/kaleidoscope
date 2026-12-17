# Developing Kaleidoscope

The [library](../src/kaleidoscope/__init__.mojo) is a Mojo source package.
The [import test](../tests/test_import.mojo) is its first client. It checks
that Mojo can find the package from outside `src/`. Start with the
[first chapter](../book/01-lexer.md) to read the language implementation.

See [Contributing](../CONTRIBUTING.md#reproduce-the-checks) for the combined
checks, including the offline browser walkthrough.

## Which tools do I need?

| What you want to do | Tools |
| --- | --- |
| Read the interactive book offline | A browser with JavaScript enabled |
| Use the library and follow Chapters 1–3 | uv, the locked Mojo compiler and a system linker |
| Emit the first MLIR module in Chapter 4 | The same tools as Part I |
| Check and execute Chapter 4 modules | `mlir-opt` for verification and `mlir-runner` for the recorded comparisons |
| Reproduce an investigation | Follow its own instructions for additional tools such as a disassembler or Lean. |

The first three chapters need no LLVM bindings. The linker helps Mojo
build an executable. Calling LLVM from inside a running program is a
separate design choice.

## Set up the toolchain

Install [uv](https://docs.astral.sh/uv/getting-started/installation/) and
a C linker. On macOS, Xcode or the Command Line Tools provide the linker.
Run the following commands from the repository root.

```sh
uv sync --locked
uv run --locked mojo --version
```

uv uses Python 3.13 from [.python-version](../.python-version) to create
`.venv/` and installs the versions recorded in [uv.lock](../uv.lock).
The initial lock selects Mojo `1.3.0rc1` (`14506857`) from Modular's
nightly index. We verified it on Apple silicon with Python 3.13.5 and
uv 0.12.5.

uv manages the tools. Mojo resolves `import kaleidoscope` through the
`-I src` search path. You can edit the library and rerun a client without
reinstalling anything.

## Run the tests and format the source

```sh
uv run --locked mojo run -I src tests/test_import.mojo
uv run --locked mojo run -I src tests/test_lexer.mojo
uv run --locked mojo run -I src tests/test_parser.mojo
uv run --locked mojo run -I src tests/test_resolution.mojo
uv run --locked mojo run --fp-mode contract=off -I src tests/test_interpreter.mojo
uv run --locked mojo run -I src tests/test_mlir.mojo
```

Expect 32 passing tests across the six clients. Mojo resolves the import
during compilation.
If it can't find `kaleidoscope`, check the working directory and the
`-I src` argument. The executable uses `std.testing.TestSuite` to discover
and run the tests in the file. The [language reference](../book/language.md)
specifies separate rounding. Use `--fp-mode contract=off` for evaluation.

Follow a single expression through all three chapters.

```sh
uv run --locked mojo run -I src examples/tokens.mojo '1 + 2 * 3;'
uv run --locked mojo run -I src examples/tree.mojo '1 + 2 * 3;'
uv run --locked mojo run --fp-mode contract=off -I src examples/run.mojo '1 + 2 * 3;'
```

To format the library and tests in place, run

```sh
uv run --locked mojo format src tests examples
```

## Check Chapter 4

Generate [the first function](../book/04-mlir.html) using only the
locked Mojo toolchain. These commands run from the repository root.

```sh
mkdir -p build
uv run --locked mojo build -I src examples/emit.mojo -o build/emit
./build/emit > build/advance.mlir
cat build/advance.mlir
```

For independent verification, put the `bin` directory of an LLVM
build with MLIR enabled on your `PATH`. The [upstream setup guide](https://mlir.llvm.org/getting_started/)
describes building the tools. Use matching binaries from one build.
We used `mlir-opt` and `mlir-runner` reporting LLVM 24.0.0git on
Apple silicon. The MLIR tools are separate from the uv lock.

```sh
mlir-opt --version
mlir-opt build/advance.mlir
uv run --locked mojo build --fp-mode contract=off -I src examples/run.mojo -o build/kaleidoscope
python3 book/site/check-mlir.py --check
```

The [replay](../book/site/check-mlir.py) emits each grouping once.
It adds a zero-argument driver for each input, converts the module
with `mlir-opt --convert-to-llvm` and executes it with `mlir-runner`.
The driver bitcasts the result to `i64` so the runner can print it
without losing a bit. We compare with the interpreter's printed
`Float64` parsed back into binary64. We distinguish signed zeros
and ignore NaN payloads as specified in the [language](../book/language.md#meaning).

The replay compares each emitted function with **its own** source.
The deliberately broken square pairs the unchanged source with the
other function's result. The extra checks cover calls, comparisons,
rounding and exceptional values. Agreement on these inputs does not
prove preservation on other inputs or other targets.

## Inspect a native build

Use the same client to build an executable, emit unoptimized LLVM IR
and inspect the target assembly. Mojo supplies all three commands.

```sh
mkdir -p build
uv run --locked mojo build -I src tests/test_import.mojo -o build/test_import
./build/test_import
uv run --locked mojo build -I src --emit llvm tests/test_import.mojo -o build/test_import.ll
uv run --locked mojo build -I src --emit asm tests/test_import.mojo -o build/test_import.s
```

The executable should report the same passing test. Look for the target
triple and the definition of `main` in `build/test_import.ll`, then find the
corresponding entry point in `build/test_import.s`. Most of the code here
belongs to the test runner. The import itself needs no runtime work.

Git ignores `build/` and `.venv/`. The commands above recreate both from
the tracked files.

## Inspect one optimized function

What instructions does Mojo generate for `x * x`? The
[inspector](../experiments/specialization/inspect.mojo) from our first
experiment asks Mojo for the code of a single function. You can run it
with the core toolchain.

```sh
lab=experiments/specialization
mkdir -p build
uv run --locked mojo build -O3 --fp-mode contract=off -I "$lab" \
    "$lab/inspect.mojo" -o build/inspect_square
./build/inspect_square 4
./build/inspect_square llvm
./build/inspect_square asm
```

The first call should print `frozen: 16.0 specialized: 16.0`. Both
versions know the definition of `square` during compilation. Only the
specialized version gives Mojo the position of each node as a parameter.

The next two calls print the code Mojo generated for the specialized
function. Look for `fmul double` in the optimized LLVM IR. On Apple
silicon we saw `fmul` followed by `ret` in the assembly.

To see how this works, find `compile_info` in the inspector. Its
`emission_kind="llvm-opt"` argument requests optimized LLVM IR during the
build. The executable prints the result when you ask for it. The earlier
`mojo build --emit llvm` command gives us unoptimized IR for the whole
client.

We use `--fp-mode contract=off` in comparisons that require separate
rounding of multiplication and addition. A single multiplication gives
the same answer either way. [Try a conditional](../experiments/specialization/README.md#can-removing-interpretation-change-which-branch-runs)
to see why the setting matters.

## Try a newer compiler

We follow new Mojo, MLIR and LLVM releases and nightly builds. The
[manifest](../pyproject.toml) sets the Mojo version range. The lockfile
keeps ordinary builds on the tested version.

To evaluate a new Mojo build, run `uv lock --upgrade-package mojo` in a
development checkout. Review the lockfile changes, sync again and repeat
the checks above. Run any executable examples from the book before
adopting the update.

If an [investigation](../experiments/README.md) needs a different compiler
or extra tools, keep that setup with the investigation. The commands in
this guide should work independently of it.
