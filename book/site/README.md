# The interactive book

Open [index.html](../../index.html) from the unpacked repository in a browser with JavaScript enabled. All fonts, scripts and figures work offline. Keep the directory structure intact so the book can reach the library, examples and research notes.

Press play on the cover, then [begin Part I](../part-i.html). Select the `+` in the program. Move the slider from 10 to 4. You should see 54 additions become two. Select a circle to trace its path back to the first call. With the keyboard, tab into the figure and use the arrow keys to move through calls in execution order.

## Follow the plus

The sign on the cover opens [the highlighted call tree](../part-i.html#plus). Follow it from [a token](../01-lexer.html#plus) to [a node](../02-parser.html#plus) to [the 54 additions](../03-interpreter.html#plus). Each chapter opens the same [reversible drawing](plus.js) one step further along. The timeline takes you through all six scenes. Under **Calls**, use the addition slider or pick a node to trace its return in the interpreter.

The byte offset belongs to the indented source in [record.js](record.js). The compact command-line version has different offsets. Both parse the same addition at `#12`. [fibonacci.js](fibonacci.js) places the invocations on the same spokes in both views. Calls are numbered on entry. Additions are numbered as their operands finish, so the first call performs the last addition. The first `fib(4)` subtree supplies the two additions that open the sum passage. The extra outer `+` comes from `x + fib(4)`.

## Where to make changes

- [The homepage](../../index.html) holds the five-part outline and the diagram. [cover.js](cover.js) connects the interpreter path to the program. The dashed paths open the outlines for Parts II and IV.
- [Part I](../part-i.html) introduces the three chapters. [part.js](part.js) reconstructs the call tree for this specific example. Each orange leaf returns one. Each branch gets a share of the circle proportional to the number of leaves below it.
- [Chapter 1](../01-lexer.html) opens with a reversible scan. The reader can edit one line, step between decisions with the timeline’s arrow keys and select a token to find the bytes it borrows.
- [Chapter 2](../02-parser.html) turns five tokens into two trees. Drag the two, change the precedence rule, or follow a pair of subtrees around [the commuting square](../02-parser.html#the-universal-property).
- [Chapter 3](../03-interpreter.html) follows a skipped call, resolves names, supplies arguments, and returns to a waiting caller. Compare the numbered body with [the calls](../03-interpreter.html#ev-calls). Then [change the threshold](../03-interpreter.html#what-can-the-program-observe) to see which rotations change the branch that runs.
- [nav.js](nav.js) supplies the book navigation and contents. The script resolves links relative to its own location so the book can live in a subdirectory or open directly from disk.
- The chapter, mathematical notes and reference Markdown files under `book/` are the originals. [render.cjs](render.cjs) writes their HTML editions, including section links and reading order. It handles the small set of formulas currently used in Part I. Check new notation visually when adding formulas.
- In [The shape of a sum](../03-interpreter.html#study), [rotations.js](rotations.js) grows the map one rotation at a time. Each line records an actual move. Retracing a line keeps both endpoints and adds no new edge. The chapter shares [the tree and arithmetic model](../passage/sums.js) with the [longer essay](../passage/README.md), which has its own drawings, checks and single-file export.
- [Part II](../part-ii.html) opens with the two routes through `advance`. [Chapter 4](../04-mlir.html) visits the leaves, writes MLIR and lets you trace operands to their definitions. [compiler.js](compiler.js) draws the three figures.

## Reproduce the opening

Run commands from the repository root. With the [locked Mojo toolchain](../../docs/development.md) installed, run

```sh
python3 book/site/record.py --check
```

[record.mojo](record.mojo) runs the actual lexer, parser, resolver and interpreter on the program from [examples/run.mojo](../../examples/run.mojo). The browser reads token spans, expressions, resolved targets and results for inputs 1 through 10 from [record.js](record.js). The browser animates these examples locally. It does not compile arbitrary source.

Omit `--check` to regenerate the recording. If the example changes, revisit the diagram captions, expression indices and the recurrence in `part.js`.

## Check the falling characters

[scan.js](scan.js) models the library lexer locally for the editable example. Each step records the byte cursor and how many tokens have been emitted. [lexer.js](lexer.js) draws the character positions between adjacent steps. A bracket marks an unfinished token. A closed box marks a token the lexer has emitted. If a later byte raises a diagnostic, the figure retains the earlier steps for inspection. The Mojo client reports the error instead of returning a partial list.

Run the following from the repository root to compare the model with [the Chapter 1 client](../../examples/tokens.mojo).

```sh
mkdir -p build
uv run --locked mojo build -I src examples/tokens.mojo -o build/book-tokens
node book/site/check-scan.cjs
```

The check compares complete token listings or the diagnostic message and location. It also checks source line references. After editing the Mojo lexer, update those references as needed and regenerate the reading editions. The figure markup lives in [lexer.html](lexer.html). The chapter’s fenced example between the two `lexer-figure` comments supplies the fallback for print and browsers without JavaScript.

## Check the trees

[trees.js](trees.js) consumes the scanner’s tokens and models precedence climbing for the small arithmetic examples. [parser.js](parser.js) draws the numbered expressions, the four readings and both paths around a constructor square. The parentheses exercise preserves the original five tokens. The `+ 1` switch changes only the browser experiment. The Fibonacci call sites come from the separate opening recording.

```sh
mkdir -p build
uv run --locked mojo build -I src examples/tree.mojo -o build/book-tree
uv run --locked mojo build -I src examples/interpretations.mojo -o build/book-read
uv run --locked mojo build --fp-mode contract=off -I src examples/run.mojo -o build/kaleidoscope
node book/site/check-trees.cjs
```

The checks compare expression numbering, printing, operation counts and evaluation against the three clients. They check both paths at each internal node, then alter one proposed parent answer and require a disagreement. These examples cover the arithmetic fragment. The general proof is in [the mathematical notes](../free-algebra.md), which also supply the two expandable sections of Chapter 2.

## Check the interpreter

```sh
mkdir -p build
python3 book/site/execution.py --check
uv run --locked mojo build --fp-mode contract=off -I src examples/run.mojo -o build/kaleidoscope
node book/site/check-execution.cjs
```

[execution.py](execution.py) makes a temporary copy of the Mojo evaluator and logs entry to the Fibonacci body and returns from `_eval` for inputs 1 through 10. Repeated invocations with the same input must have identical recordings. Omit `--check` to update [frames.js](frames.js). [execution.js](execution.js) expands the recording into separate calls, combining some returns into a single step for the reader. A return from `#13` includes the selected literal or addition. The browser replays these fixed examples offline.

[check-execution.cjs](check-execution.cjs) compares the diagrams with the unmodified client and checks the order of the five calls and returns against the opening of the sum passage. The missing name is a real resolution diagnostic. Visiting all the children is a counterfactual illustration that stops after four entries. The checks never run the divergent call on its own.

The comparison starts with your last tree. Change the threshold while keeping the leaves fixed. The client checks all five sums against all three thresholds. The proof foldout asks whether forgetting parentheses is possible. Its diagram checks one word at a time with the threshold fixed to the first leaf. The argument for arbitrary words is in the text.

## Check the emitter

First [build the two clients](../../docs/development.md#check-chapter-4). Then run

```sh
node book/site/check-emission.cjs
python3 book/site/check-mlir.py --check
```

The editable exercise uses [emission.js](emission.js) with the Chapter 1 scanner and Chapter 2 parser. It models one expression in `x` with browser numbers. The Node check compares its modules with the Mojo client and its answers with the interpreter. No MLIR installation is required for this check.

The opening and final square use [results.js](results.js). The Python check requires the two MLIR tools and runs both compiled functions on four inputs, plus twelve other programs. Omit `--check` to regenerate the recording. The rows hold decimal strings so they can be read as exact integers. Check the first figure’s node positions and captions if you change the opening function.

## Build and check the reading editions

The HTML editions are checked in. Only contributors rebuilding or testing them need Node. We used Node 22.17.1. Install the locked tools under the ignored `book/node_modules/` directory.

```sh
npm ci --prefix book --ignore-scripts
node book/site/render.cjs --check
```

Omit `--check` after editing Markdown to update the HTML. Commit the two editions together.

For the browser walkthrough, install Playwright’s Chromium once or set `CHROMIUM` to an existing Chromium executable and skip the install command.

```sh
PLAYWRIGHT_SKIP_BROWSER_GC=1 book/node_modules/.bin/playwright install chromium --only-shell
node book/site/browser.cjs
node book/site/lexer-browser.cjs
node book/site/parser-browser.cjs
node book/site/interpreter-browser.cjs
node book/site/plus-browser.cjs
node book/site/compiler-browser.cjs
node book/passage/browser.cjs
```

The book walkthrough blocks network requests, checks local links and horizontal overflow, and follows the reading path from the cover through Part I and into Chapter 4. The lexer walkthrough tests the pause at byte 3, both predictions, reversible motion, editable examples and the Mojo view. The parser walkthrough covers grouping, list numbering, recursive calls, diagnostics, the four readings, the square and the static fallback. The interpreter walkthrough exercises the doubling grid, both squares, reversible rotations, the closing edge in both directions and the proof. The plus walkthrough checks every addition and the round trip from the cover. The compiler walkthrough follows emitted operands and changes the grouping on one side of the square. The last command replays the independent essay. See the [essay checks](../passage/README.md) for numerical comparisons and the single-file edition.

## Film the README preview

With the browser tools above and FFmpeg on your path, run
`node book/site/preview.cjs` from the repository root. It moves the Chapter 1
slider through the first four scenes, then writes the animation and its
reduced-motion still to `docs/images/`. Review both images before committing.
Fonts and rasterization vary by system.
