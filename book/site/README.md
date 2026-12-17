# The interactive book

Open [index.html](../../index.html) from the unpacked repository in a browser with JavaScript enabled. All fonts, scripts and figures work offline. Keep the directory structure intact so the book can reach the library, examples and research notes.

Press play on the cover, then [begin Part I](../part-i.html). Select the `+` in the program. Move the slider from 10 to 4. You should see 54 additions become two. Select a circle to trace its path back to the first call. With the keyboard, tab into the figure and use the arrow keys to move through calls in execution order.

## Where to make changes

- [The homepage](../../index.html) holds the five-part outline and the diagram. [cover.js](cover.js) connects the interpreter path to the program. The dashed paths open the outlines for Parts II and IV.
- [Part I](../part-i.html) introduces the three chapters. [part.js](part.js) reconstructs the call tree for this specific example. Each orange leaf returns one. Each branch gets a share of the circle proportional to the number of leaves below it.
- [nav.js](nav.js) supplies the book navigation and contents. The script resolves links relative to its own location so the book can live in a subdirectory or open directly from disk.
- The chapter, interlude and reference Markdown files under `book/` are the originals. [render.cjs](render.cjs) writes their HTML editions, including section links and reading order. It handles the small set of formulas currently used in Part I. Check new notation visually when adding formulas.
- [The shape of a sum](../passage/README.md) has its own figures, checks and single-file export. The export omits the book navigation.

## Reproduce the opening

Run commands from the repository root. With the [locked Mojo toolchain](../../docs/development.md) installed, run

```sh
python3 book/site/record.py --check
```

[record.mojo](record.mojo) runs the actual lexer, parser, resolver and interpreter on the program from [examples/run.mojo](../../examples/run.mojo). The browser reads token spans, expressions, resolved targets and results for inputs 1 through 10 from [record.js](record.js). The browser animates these examples locally. It does not compile arbitrary source.

Omit `--check` to regenerate the recording. If the example changes, revisit the diagram captions, expression indices and the recurrence in `part.js`.

## Build and check the reading editions

The HTML editions are checked in. Only contributors rebuilding or testing them need Node. We used Node 22.17.1. To keep the tools under the ignored `build/` directory, run

```sh
npm install --prefix build/book-tools --no-save marked@17.0.5 playwright@1.62.1
export NODE_PATH="$PWD/build/book-tools/node_modules"
node book/site/render.cjs --check
```

Omit `--check` after editing Markdown to update the HTML. Commit the two editions together.

For the browser walkthrough, install Playwright’s Chromium once or set `CHROMIUM` to an existing Chromium executable and skip the install command.

```sh
build/book-tools/node_modules/.bin/playwright install chromium
node book/site/browser.cjs
```

The walkthrough blocks network requests, checks local links and horizontal overflow, and follows the reading path from the cover through the finale and back. It exercises all ten inputs, keyboard navigation and reduced motion at touch widths. See the [essay checks](../passage/README.md) for the numerical comparisons and the separate walkthrough of the finale.
