# Developing Kaleidoscope

The [library](../src/kaleidoscope/__init__.mojo) is a Mojo source package.
The [import test](../tests/test_import.mojo) is its first client. It checks
that Mojo can find the package from outside `src/`. The language
implementation described in the [chapter outline](../README.md) is still
ahead of us.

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
```

Expect one passing test. Mojo resolves the import during compilation.
If it can't find `kaleidoscope`, check the working directory and the
`-I src` argument. The executable uses `std.testing.TestSuite` to discover
and run the tests in the file.

To format the library and tests in place, run

```sh
uv run --locked mojo format src tests
```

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
