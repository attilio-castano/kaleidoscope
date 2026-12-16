# What does one `comptime` buy us?

Consider two ways of running the same straight-line program. In both,
instruction `i` writes register `i` and can read earlier registers.

```mojo
for i in range(n):
    r[i] = step(tape[i], r, x)
```

```mojo
comptime for i in range(n):
    r[i] = step(tape[i], r, x)
```

Both call the same ordinary Mojo function with runtime branches. The
second loop expands once per instruction during compilation. Can the
optimizer then see through `step`?

**For these two programs, yes, if we also expose the tape and inline the
helpers.** With automatic inlining, calls to `step` survived. Selecting
opcodes explicitly with `comptime if` worked under either inlining policy.

## Reproduce

From the repository root, run

```sh
uv sync --locked
.venv/bin/python experiments/specialization/straight/verify.py
```

The [verifier](verify.py) uses the locked offline Mojo compiler and writes
to `build/specialization/straight/`. Read `forced.ll` for the emitted LLVM
IR and `*.disasm` for disassembly of the actual shared libraries on Apple
silicon. We used Mojo 1.3.0rc1 (14506857), Python 3.13.5, an Apple M4 Pro
and macOS 26.7.3. The measured [kernels](kernels.mojo) have SHA-256
`605139630e65a6f737539f4083cdb7ee79ea3630770590c21f7715e6c5471267`.

All builds use `-j 2 -O3`. The primary comparison uses
`--fp-mode contract=off`. The verifier checks the observed code shapes
and contraction counterexample on macOS arm64 with `otool -tv`. Another
target or compiler may make different optimization choices.

## The comparison

The cases are `square(x) = x*x` and `poly(x) = (x*x + 2*x) + 1` with
`Float64` inputs. Even in the dynamic controls we give Mojo the tape length
(two or seven). Only the dynamic controls receive the instructions from the
caller. The other cases fix the program before the caller supplies `x`.

| Variant | Tape and dispatch | Forced inlining, square / poly | Automatic, square / poly |
| --- | --- | ---: | ---: |
| `hand` | Handwritten expressions | 2 / 6 | 2 / 6 |
| `dynamic` | Runtime tape, ordinary loop | 210 / 201 | 33 / 50 |
| `dynamic_unroll` | Runtime tape, expanded loop | 347 / 1358 | 19 / 120 |
| `ordinary` | Known tape, ordinary loop | 206 / 230 | 33 / 60 |
| `unroll` | Known tape, expanded loop | 2 / 6 | 18 / 97 |
| `staged` | Tape parameter, compile-time opcode selection | 2 / 6 | 2 / 6 |
| `inline` | As above, with an inline MLIR `pop.mul` template | 2 / 6 | 2 / 6 |

Counts are instructions in each exported body, including cold paths and
excluding callees. They measure local code size. For example, with
`-D FORCE_INLINE=false` the 18-instruction square in `unroll` still calls
`step` twice, once by tail call. With `@inline(.always)` and a dynamic tape,
expanding the loop duplicates dispatch and bounds checks. Turning off
assertions alone (`-D ASSERT=none`, inspected separately) reduces the
forced-inline `ordinary` bodies to 40 and 64 instructions, with dispatch
still present.

For forced inlining, `unroll`, `staged` and `inline` already matched
`hand` in the bodies from `--emit llvm`. The disassembled square in all
four cases was

```asm
fmul d0, d0, d0
ret
```

The explicit MLIR multiplication used Mojo's internal `_mlir_value` and
`pop.mul` operation. Ordinary multiplication obtained the same code without
that dependency.

## How much MLIR can we write inline?

The `inline` variant uses one operation. Here `a` and `b` are raw values
obtained from the two Mojo operands with `._mlir_value`.

```mojo
var t = __mlir_op[`pop.mul %{a}, %{b} : %{type_of(a)}`]
```

Ordinary floating-point multiplication and this spelling gave us the same
instructions. A clue appears in the
[Mojo implementation of multiplication](https://github.com/modular/modular/blob/0f0d62da9d2f3c75bf7e7841d7909cdb281eb62d/Mojo/stdlib/std/simd.mojo#L1290-L1292),
which already calls `pop.mul`.

Can we ask the parser to construct a string of MLIR and pass it to this
interface? Run [five small probes](../inline.py) from the repository root.

```sh
uv run --locked --offline python experiments/specialization/inline.py
```

| Form tried on the locked CPU compiler | Observation |
| --- | --- |
| One backtick template with `pop.mul` | `fmul`, return |
| Use its result in a second template with `pop.add` | `fmul`, `fadd`, return |
| Bind the same template text to a `comptime` name and supply the name | Requires a backtick string |
| Write both operations inside one template | Expects exactly one operation |
| Try `arith.mulf` | Compiler reports the `arith` dialect is unregistered on this target |

The two-operation rejection repeats the multiply so that each operation
has valid operands by itself. The output directory
`build/specialization/inline/` contains the precise inputs and diagnostics.

The [template parser](https://github.com/modular/modular/blob/0f0d62da9d2f3c75bf7e7841d7909cdb281eb62d/Mojo/lib/MojoParser/ExprNodes.cpp#L3179-L3224)
and [operation count check](https://github.com/modular/modular/blob/0f0d62da9d2f3c75bf7e7841d7909cdb281eb62d/Mojo/lib/ToolCommon/MLIROpFString.cpp#L317-L331)
help explain the first two restrictions. These source links point to a
separate Modular checkout at `0f0d62d`. The observations come from the
locked binary `14506857`. Dialect availability and syntax may change.

So we can choose and compose individual operations while specializing a
Mojo function. Generating the text of a complete MLIR module and handing
it to a compiler is a separate experiment. The [algebra example](../algebra/README.md)
shows where a *computed* string does work. We can give it to our own
Kaleidoscope parser.

## A difference that changes the answer

With contraction disabled, each variant passed 1,040 inputs per program
under each inlining policy. The Python reference computes the expressions
in the written order. Inputs include signed zeros, subnormal values,
infinities, NaN and 1,024 seeded binary64 bit patterns. Comparison preserves
the sign of zero and treats all NaNs alike. Each dynamic export also ran a
second tape with a different final instruction.

Now permit contraction with `--fp-mode contract=fast` and force inlining.
For the polynomial, take $x=-1-\delta$ with $\delta=5\cdot 2^{-29}$. We
observed two answers from one shared library.

| Result | Variants |
| --- | --- |
| $+0$ | `ordinary`, `dynamic`, `dynamic_unroll` |
| $2^{-53}$ | `hand`, `unroll`, `staged`, `inline` |

Why? $x^2=1+2\delta+\delta^2$, where $2^{-54}<\delta^2<2^{-53}$.
Rounding the square first drops $\delta^2$. Adding $2x$ gives exactly
$-1$, and the final addition gives zero.

The other four bodies contain `fmadd`. Computing $x^2+2x$ with one rounding
gives the nearest binary64 value to $-1+\delta^2$, namely $-1+2^{-53}$.
Adding one leaves $2^{-53}$. The spacing just above $-1$ is half the spacing
just above $+1$.

Here, exposing the computation to the optimizer changes whether a subsequent
test for zero would succeed. A claim that specialization preserves results
needs a floating-point contract.

### How many inputs change the branch?

Put the polynomial in a conditional and ask which arm it selects.

```text
def f(x) if x*x + 2*x + 1 then 7 else 9;
```

There is a whole interval around our example. Write
$x=-1-k\,2^{-52}$, so an increment of one in the positive integer $k$
takes us to the next binary64 value away from zero. The rounding argument
above applies whenever

$$
2^{-54} < (k\,2^{-52})^2 < 2^{-53}
\quad\Longleftrightarrow\quad
2^{50} < k^2 < 2^{51}.
$$

The solutions are 33,554,433 through 47,453,132. Our original witness
has $k=41{,}943{,}040$. At the lower neighbor the fused sum is exactly
halfway between two values. Rounding ties to even gives $-1$. At the upper
neighbor the separately rounded square moves up one unit and both answers
are nonzero.

| $k$ | Separate multiply and add | Fused multiply-add | Branch results |
| ---: | ---: | ---: | --- |
| 33,554,432 | $+0$ | $+0$ | 9 and 9 |
| 33,554,433 through 47,453,132 | $+0$ | $2^{-53}$ | 9 and 7 |
| 47,453,133 | $2^{-52}$ | $2^{-53}$ | 7 and 7 |

[Walk the interval](../rounding.mojo) with the source evaluator. Construct
$x$ directly from its bits and check the polynomial and conditional in
separate, non-inlined functions. The argument to each executable tells
the test which arithmetic to expect in the specialized version.

```sh
lab=experiments/specialization
out=build/specialization
mkdir -p "$out"
uv run --locked --offline mojo build -j 2 -O3 --fp-mode contract=off \
    -I "$lab" "$lab/rounding.mojo" -o "$out/separate"
"$out/separate" separate
uv run --locked --offline mojo build -j 2 -O3 --fp-mode contract=fast \
    -I "$lab" "$lab/rounding.mojo" -o "$out/fused"
"$out/fused" fused
```

On the M4 Pro the run with contraction off found 0 changed branches
in 13,898,702 inputs. With contraction permitted the count was
**13,898,700**. The two neighbors agreed on the branch. This count
describes the tested interval. It says nothing about how often a real
program encounters such inputs.

The [replay](../replay.py) also disassembles the test executables on
Apple silicon. Look for `fmadd` in both specialized functions in
`build/specialization/replay/rounding-fast.disasm`. The conditional uses
`fcmp` and `fcsel`. Changing the selected arm needn't involve a machine
branch instruction.

## Calling the kernels

The exported C names are `straight_{square,poly}_{variant}`. All take a
`double x` and return a `double`. The two dynamic variants take a second
argument, a pointer to a fixed-length array of instructions. This is a
trusted test interface. Use the exact lengths and valid backward references
as in [verify.py](verify.py). Each instruction holds three native signed
integers, `(kind, a, b)`. Kinds 0, 1, 2 and 3 denote the input, integer
literal `a`, addition and multiplication, respectively.
