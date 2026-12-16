# What did specialization cost?

We can ask two different questions of the same program. How much work can
we remove from each call? How much work must we do before the first call?

[The experiment](README.md) · [All 42 comparisons](measurements.csv) · [Measurement code](measure.py)

## Keep the program fixed

Give five implementations the same unary function and the same binary64
argument. For each applicable case, build a separate library exporting just
`calculate(x)`. The caller supplies `x` at runtime.

| Name in the data | What the compiler knows |
| --- | --- |
| `hand` | A direct Mojo expression or recursive function |
| `frozen` | The parsed program in read-only storage. The evaluator follows indices at runtime. |
| `static` | The program **and** the position of the evaluator in it |
| `outlined` | The same information, with a shared, non-inlined body for each called definition |
| `postorder` | A fixed sequence of nodes, each with its own temporary. Only for straight-line expressions. |

The [frozen control](engine.mojo) gives the interpreter a head start.
It pays for parsing **once during compilation** and keeps no per-call
parser, name lookup or syntax allocation. This isolates the cost of
walking a known program. We also check a runtime parser and interpreter
in [the correctness tests](check.py).

## Look at every instruction

We compared the entire machine code section (`__TEXT,__text`) of each
library with the handwritten version. Sizes are in bytes. A dash means
the evaluator rejects that program.

| Definition | Hand | Frozen | Static | Outlined | Postorder |
| --- | ---: | ---: | ---: | ---: | ---: |
| `x*x` | 8 | 2,640 | 8 | 12 | 8 |
| `x*x+2*x+1` | 24 | 2,640 | 24 | 28 | 24 |
| Fibonacci | 76 | 2,644 | 228 | 80 | — |
| Even and odd | 60 | 2,644 | 60 | 68 | — |
| 64 steps of Horner's rule | 520 | 2,640 | 520 | 524 | 520 |

For **seven of the eight programs**, including the four sizes below, the
static version matched the handwritten instruction words exactly. So did
all six postorder versions. Equal length alone would have been a weaker
test. The frozen sizes include shared helpers and error paths. Only a
fraction of those instructions run during a successful call.

Fibonacci explains why we look beyond the exported entry. The static
library contains three 19-instruction bodies, one for the entry and two
specialized helpers. Each compares the input with 3, branches, makes two
direct calls on the recursive path and adds their results. There is no
node dispatch. The `outlined` version routes the first invocation and both
recursive calls to one target. The entry is now a single branch followed
by one copy of the body. The handwritten version needs only the body.

Try the same policy on even and odd. The static version becomes a single
loop, down to the same backward branch as the handwritten version.
Outlining leaves two functions that transfer control to each other.
Sharing can prevent a useful optimization.

## Change only the runtime input

Here are median nanoseconds per call. We timed batches of independent calls,
all with the same input within a batch. The numbers include an indirect
call, a store and loop overhead. They describe throughput in this harness.
A value below one nanosecond tells us little about the latency of a single
multiplication.

| Input | Hand | Frozen | Static | Outlined | Postorder |
| --- | ---: | ---: | ---: | ---: | ---: |
| Square at 1.25 | 0.78 | 5.49 | 0.78 | 0.78 | 0.78 |
| Polynomial at 1.25 | 0.78 | 20.24 | 0.78 | 0.78 | 0.78 |
| Fibonacci at 10 | 79.35 | 2,661.13 | 73.99 | 89.57 | — |
| Fibonacci at 20 | 9,634.77 | 315,312.50 | 9,375.00 | 9,671.88 | — |
| Even at 100 | 32.06 | 2,808.11 | 32.06 | 44.60 | — |

For Fibonacci at 20, the static and handwritten ranges overlapped
(9.20–10.47 and 8.84–10.97 microseconds). We have good evidence that
removing the traversal mattered on this machine. We have little reason
to rank the two fast versions. Outlined even was particularly noisy,
ranging from 44.49 to 82.06 ns.

## Change only the source size

Start with $y_0=x$ and repeat $y_{i+1}=y_i x+1$. Expand the expression
in the source and keep $x=0.5$. Each step adds four syntax nodes. For
example, two steps give `((x*x+1)*x+1)`.

| Steps | Nodes | Build seconds, hand / frozen / static / postorder | Static code (B) | Frozen constants (B) | ns per call, frozen / static / postorder |
| ---: | ---: | --- | ---: | ---: | --- |
| 1 | 5 | 1.44 / 1.66 / 1.64 / 1.65 | 16 | 551 | 10.12 / 0.78 / 0.78 |
| 4 | 17 | 1.42 / 1.69 / 1.67 / 1.68 | 40 | 1,031 | 48.71 / 0.78 / 0.78 |
| 16 | 65 | 1.42 / 1.71 / 1.94 / 1.83 | 136 | 2,951 | 484.01 / 2.61 / 2.61 |
| 64 | 257 | 1.44 / 1.92 / 5.98 / 2.78 | 520 | 10,631 | 2,027.83 / 23.02 / 23.02 |

Two patterns are easy to miss. Frozen code stays at 2,640 bytes while
`__TEXT,__const` grows by 160 bytes per step. The static and postorder
libraries have no such section here. They use two more instructions per
step, a multiply and an add. Neither retains a runtime array of results.

The second pattern concerns the compiler. At 64 steps, static builds
took 5.93–6.06 s and postorder builds took 2.72–2.79 s, even though
their output instructions were identical. Median maximum resident sizes
were 319, 407, 453 and 439 MiB respectively for hand, frozen, static and
postorder. The measurements don't isolate which compiler pass accounts
for the difference.

When might the extra build time pay off? Using just the 64-step medians,
postorder costs 0.86 s more than frozen and saves about 2.00 microseconds
per call. The quotient is about **430,000 calls**. For the recursive
static traversal it is about **two million**. Both estimates assume a
fresh build, this input and this caller. A program already compiled for
other reasons faces a different tradeoff.

## Did the result repeat?

We [repeated the full comparison](repeat.csv) from a clean archive of
`59337fd`, with a fresh environment on the same computer. All 38 libraries
reproduced the section sizes and the same matches against handwritten
code. At 64 steps the static and postorder builds took 5.92 and 2.67 s
respectively. Their throughput was 22.61 and 22.93 ns per call. The
second run supports the build-time difference. The small change in
throughput is a useful reminder that even identical instruction words can
give different timings.

## Reproduce the comparison

We used revision `007805a` of this experiment with the lockfile from
`cb877ec` on an Apple M4 Pro, 14 CPU cores, 24 GB unified memory, macOS
26.7.3 arm64, Mojo 1.3.0rc1 (`14506857`), CPython 3.13.5 and uv 0.12.5.
The measurements use Apple's `time`, `size` and `otool`. From the
repository root after [setup](../../docs/development.md), run

```sh
uv run --locked --offline python experiments/specialization/measure.py
uv run --locked --offline python experiments/specialization/report.py
```

1. [measure.py](measure.py) writes small Mojo callers to
   `build/specialization/costs/`. The caller fixes the source, arithmetic
   order, imports and C calling convention. Every build uses
   `-j 2 -O3 --Werror --fp-mode contract=off --emit shared-lib` and the same
   import path.
2. Three shuffled passes (seed 617) build 38 libraries each, sequentially.
   Each build gets a fresh `MODULAR_CACHE_DIR`. OS caches may stay warm.
   `/usr/bin/time -lp` wraps `mojo build`, including startup and linking.
   We record wall time and maximum resident set size, then read the section
   sizes with `size -m`. The two reported sections omit metadata, stubs,
   padding and other parts of the file.
3. Check the last build of each case against an independent calculation
   at 1, 2, 3 and every measured input. Python selects a function pointer.
   The separately compiled [Mojo timing loop](batch.mojo) calls it and
   keeps the result. Check `batch.disasm` for the indirect `blr` and store
   inside the loop between the two clock reads.
4. Double the batch size until a trial lasts at least 3 ms or reaches
   $2^{23}$ calls. Shuffle the jobs in each of 11 rounds. This gives
   462 timed batches. We didn't control CPU frequency, core selection or
   other machine activity. Ranges are observed extrema.
5. [report.py](report.py) checks repeat counts and section lengths, compares
   the instruction words from `otool -t` and writes `summary.csv`.
   [The saved summary](measurements.csv) includes minima, medians and
   maxima. `builds.csv`, `runs.csv`, metadata, generated sources, binaries
   and disassembly stay under `build/`. Fibonacci's two inputs reuse the
   same build measurements.

For a shorter trial add `--repeats 1 --sizes 4 16` to the first command.
The two commands replace the previous run's output in the build directory.

We also checked the largest setting the script accepts with
`--repeats 1 --sizes 128` on `d83f724`. The 513-node expression produced
the same 1,032 bytes of instructions in the handwritten, static and
postorder cases. This was a single build per case. The limit of 128 steps
is a choice of test budget. The compiler's limit remains open.
