# The shape of a sum

*What does a Fibonacci number have to do with a pentagon?*

[Chapter 3](../03-interpreter.html#study) of [Kaleidoscope in Mojo](../../index.html) lets you discover the pentagon one rotation at a time. This independent essay follows the same trees further. You can start at the beginning or [try the two routes](index.html#paths) between exact answers.

Open [index.html](index.html) in a browser from your checkout. On GitHub,
download the repository first. The passage needs JavaScript and works
offline. No server, packages or compiler are needed to read it.

- Follow a call by selecting its circle. Play the trace or step through it.
- Scrub from calls to additions. Bring in `x` and drag an edge partway.
  Pull back before releasing to undo the move.
- On the pentagon, selecting a vertex inspects it directly. The step
  buttons follow edges and keep a trail. Change `x` to see which edges
  preserve the answer. At $2^{53}$ step from B to C. Switch between
  **Show the sum** and **Run the if** to see the edge change.
- In **Spacing**, press play to follow $11 \to 22 \to 44$. Drag the
  slider back to see the grid contract. Pick a different solid point in
  the bottom row. Which part of its binary representation stays fixed?
- Continue to **Float64 spacing**. Choose $2^{52}$ and then $2^{53}$.
  Watch the blue point at $x+1$. Drag the orange mark to $x-1$ and
  repeat. Why do the two sides behave differently?
- In **Rounding**, play A and watch the three orange $-1$ marks appear.
  Drag the slider back to the moment just before a tie breaks. Pick
  a letter on the pentagon to replay the same addition number in another
  tree. In E two ones meet first. In D all three meet before reaching $x$.
- Inspect B at its root. The final addition fits exactly. Which node
  explains why the answer is still one unit low?
- Compare the two routes at four significant bits. Slide up to 53 and
  look inside A and C. The final two notes connect the passage to the
  [free algebra](../free-algebra.md) and the [research](../../experiments/reassociation/README.md).

The menu has a reduced motion setting. It starts with your system
preference. You can use Tab and Enter on the figures, arrow keys on the
sliders, grid points, power buttons and integer ruler, and Escape to close notes.
Each figure has its own reset button.

## A single file to share

Run this from the repository root with Python 3.

```sh
python3 book/passage/export.py
```

Send `build/the-shape-of-a-sum.html` or open it locally. The
[exporter](export.py) embeds the scripts, style sheet and mark. It keeps
the two endnotes and omits links to files outside the standalone edition.

## What runs in the browser?

[The model](sums.js) unfolds the two recursive operands in the order used
by the [interpreter](../../src/kaleidoscope/interpreter.mojo). It records
entry and return for five calls. The trace is specific to this recursion.
The resulting three leaves
have indices 1, 2 and 3. Reserving index 0 for `x` lets us recognize
`x + ((1 + 1) + 1)` as tree D without changing any leaf's identity.

An internal node has the identity of the gap between its two operands.
A rotation exchanges the roles of two gaps. [The drawing](figure.js)
interpolates their positions while the ordered leaves stay put. The
[essay controls](passage.js) connect this geometry to the arithmetic and
to the source that a reader can copy into the Chapter 3 interpreter.

The arithmetic model uses exact nonnegative integers (`BigInt`), rounding
each sum to a chosen number of significant bits with ties to even. It
only models the range used here. All leaves are exactly representable.
The browser runs this model locally. The Source panel shows a corresponding
Kaleidoscope program and its expected binary64 result. The smaller
precisions are deliberate simulations. In the square, the lower route
uses the browser's binary64 arithmetic as a second evaluation.

The four-bit illustration centres three intervals on the page, with the
same length per unit in all three. A point keeps its index $k$ in
the grid $2^e(1+k/8)$ as the exponent changes. The open right endpoint
belongs to the next interval. Only the three rows represent machine
numbers. Sliding between them interpolates positions in the drawing.
The symmetry note allows every integer exponent. Real floating-point
formats have a finite range.

The first two rows meet at 16. The gaps on either side match the
gaps at $2^{53}$ in binary64. The number line keeps a fixed scale as
the centre $x = 2^e$ changes. In the normal range shown, the
[binary64 format](https://docs.oracle.com/cd/E19957-01/806-3568/ncg_math.html)
gives 52 fraction bits after a leading one. The gap just above $x$
is $2^{e-52}$. The gap just below is half as large. The drawing uses
small displacements from $x$ so it can place the exact integer $x+1$
even when binary64 would round it back to $x$.

In section 6 the leaves stay in order across all five trees. At each
node the ruler receives the exact sum of the two values its children
returned. The blue result goes back into the tree. The signed mark at
the node is the returned value minus that local sum. **Error so far**
adds the marks in evaluation order. At the root they sum to the final
answer minus the sum of the original leaves. For small sums the ruler
shows integer ticks only. Near $2^{53}$ it shows neighbouring Float64
values and the parity of their last stored bits.

## Replay the checks

After [toolchain setup](../../docs/development.md#set-up-the-toolchain) use
Node.js and the locked Python environment from the repository root.

```sh
mkdir -p build
uv run --locked mojo build --fp-mode contract=off -I src examples/run.mojo -o build/kaleidoscope
uv run --locked python book/passage/check.py
```

[The Node checks](check.cjs) verify the order of events, the reversible
moves around the pentagon and the sum of the three local errors.
[The Python replay](check.py) compares the five trees and 3,000 additions
against the [research model](../../experiments/reassociation/sums.py).
It checks both gaps at each of five powers of two with `math.nextafter`
and checks 105 programs with the Chapter 3 executable, including the
eight doubling paths, all 45 integer ruler positions across those powers
and the Fibonacci examples.

For an optional [browser walkthrough](browser.cjs), make the Playwright
package and Chromium available to Node. Set `CHROMIUM` to a browser
executable to use an existing installation. Run both versions after export.

```sh
node book/passage/browser.cjs
node book/passage/browser.cjs build/the-shape-of-a-sum.html
```

The walkthrough blocks network requests and checks motion on desktop,
touch and reduced motion on two narrow screens, all five rounding
traces, seeking across a tie, both routes and the commuting square.
The initial checks used Node 22.17.1, Playwright 1.62.1,
Chromium headless shell build 1208 and the [locked Mojo compiler](../../docs/development.md#set-up-the-toolchain)
on Apple silicon.
