# Contributing to Kaleidoscope

[Read the book](README.md#read-the-book) · [Develop the library](docs/development.md) · [Work on a figure](book/site/README.md)

A good first contribution can be a question. Where did you lose track of
the program? Tell us the chapter, what you tried and what you expected.
For a figure, include the browser, screen size and the last step you took.

## Find the source

| If you want to change… | Start here | Check your work |
| --- | --- | --- |
| What a program means | [Language reference](book/language.md), [library](src/kaleidoscope/) and [tests](tests/) | `make test` |
| How a chapter reads | The numbered Markdown files in [book/](book/), [craft](docs/craft.md) and [rhythm](docs/rhythm.md) | Regenerate the HTML and run `make browser` |
| What moves on screen | [Figure guide](book/site/README.md) and [essay guide](book/passage/README.md) | `make figures` and `make browser` |
| What the compiler emits | [Emitter](src/kaleidoscope/mlir.mojo) and [Chapter 4](book/04-mlir.md) | `make test figures` and, with MLIR tools, `make mlir` |
| A conjecture or a proof | [Mathematical guide](docs/mathematics.md) and [investigations](experiments/README.md) | State assumptions and include a small example someone can check |

## Reproduce the checks

Run from the repository root. For the library alone, install [uv and a C
linker](docs/development.md#set-up-the-toolchain), then run `make test`.
For the full walkthrough we also use Node 22.17.1 with npm and Chromium.

```sh
uv sync --locked
npm ci --prefix book --ignore-scripts
PLAYWRIGHT_SKIP_BROWSER_GC=1 book/node_modules/.bin/playwright install chromium --only-shell
make check
```

An existing Chromium executable can be used by setting `CHROMIUM` to its
absolute path and skipping the browser install. On Linux, add `--with-deps`
to the install command if the system libraries are missing.

- `make test` runs all six Mojo clients in `tests/`.
- `make figures` builds the clients in `examples/`, compares the browser
  models with Mojo and checks the numerical examples in the longer essay.
- `make browser` checks the generated chapters and walks through the book
  offline at desktop and phone widths.
- `make check` runs all three. To also execute the emitted code, install
  [matching MLIR tools](docs/development.md#check-chapter-4) and run
  `make check mlir`. The external tools are separate from the lockfile.

The [development guide](docs/development.md) and [site guide](book/site/README.md)
give individual commands if you don't use Make.

## Send a change

1. Pick one example that makes the difference visible. For a bug, add a
   test that fails before the fix. Preserve separate rounding in the interpreter.
2. For chapter edits, run `node book/site/render.cjs` and commit the Markdown
   and generated HTML together. The cover and part openings are hand-written.
   [Regenerate recordings](book/site/README.md#reproduce-the-opening) only
   after you understand why an answer changed.
3. For a figure, try the keyboard, a narrow screen and reduced motion.
   Give readers a way to follow the example without running the animation.
4. In the pull request, give a short path to the change, the commands you
   ran and anything you couldn't verify. A before-and-after picture helps
   with visual changes. For a numerical claim, include the input and the
   two answers.

To share the book offline, commit your changes and run `make book` in a
Git checkout. Extract `build/book.zip` and open `index.html`. The archive
uses the committed tree at `HEAD` and excludes installed dependencies.

## Review and publication

The Kaleidoscope workflow runs the library, figure and browser checks
on pull requests and pushes to `main`. It also checks the local links in
an unpacked copy of the book, then offers that directory as the
`kaleidoscope-book` artifact. Download it from the workflow run, extract
it and open `index.html`. To repeat the link check locally, extract
`build/book.zip` into a fresh directory and pass its path to
`uv run --locked python book/site/links.py`.

The workflow leaves native MLIR execution and research computations to
separate local checks. Report those results explicitly when changing them.

Publishing is a separate maintainer decision. The Pages deployment uses
the same checked directory, including the linked source code and research
notes. Once Pages is configured to use GitHub Actions and the workflow
is on `main`, a maintainer can manually run **Kaleidoscope** on `main`
with **Publish the checked book** selected. A pull request, a merge or
a manual run with the default settings cannot deploy the book. Check the
deployed cover and a chapter link before adding a public URL to the README.
