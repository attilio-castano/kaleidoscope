# What can we learn by changing the meaning of multiplication?

Take one program from [interpretations.mojo](interpretations.mojo).

```mojo
def polynomial[A: Arithmetic](x: A, one: A) -> A:
    return x * x + (one + one) * x + one
```

The caller supplies the meanings of `x`, `one`, addition and multiplication.
Which kind of answer would you like?

| Choice of `A` | Result |
| --- | --- |
| `Number` | A floating-point value |
| `Dual[Number]` | Its value and a forward derivative |
| `Expression` | Kaleidoscope source with constant subexpressions folded |
| `Dual[Expression]` | Source for both the value and the derivative |

This is a small arithmetic example of the
[final encoding of Carette, Kiselyov and Shan](https://www.cas.mcmaster.ca/~carette/publications/jfp.pdf).
The program already lives in Mojo. We can interpret it without building or
dispatching on a syntax tree. The `Number` wrapper lets us declare the new
[trait](https://mojolang.org/nightly/docs/manual/traits/) on a type we own.

## Follow the derivative

Represent a value and its tangent by a pair. Add componentwise. Multiply
using the product rule.

$$
(a,u) (b,v) = (ab, ub + av).
$$

Give `x` the pair $(x,1)$ and `one` the pair $(1,0)$. For expressions built
from those leaves, addition and multiplication, the second component is the
formal derivative over the reals. The seeds establish the base cases, and
each operation preserves the claim by the sum or product rule. This is
[forward differentiation](https://www.jmlr.org/papers/v18/17-468.html).

Now do the same arithmetic with expressions during Mojo compilation.
Whenever both operands are known integers, compute the result. Otherwise,
print a parenthesized expression. The only known values here are 0, 1 and 2,
all exactly representable in binary64. A general floating-point folder
would have to account for rounding and overflow.

```text
def f(x) (((x*x)+(2*x))+1);
def df(x) ((((1*x)+(x*1))+((0*x)+2))+0);
```

[bridge.mojo](bridge.mojo) passes these **computed strings** to the
[source specializer](../engine.mojo). The parser and the arithmetic
interpretation meet inside a single Mojo compilation. There is no file of
generated source between them.

There are two routes from the polynomial to a numerical derivative. We
can run the product rule on numbers, or run it on expressions and then
evaluate the printed result. Why expect agreement? For this example,
each operation on expressions either computes an exact small constant
or prints the same operation on its two operands in the same order.
Provided parsing preserves that grouping and evaluation uses the same
arithmetic, the two routes agree by induction on the expression.

## A multiplication worth keeping

Why keep `0*x`? Try positive infinity. The product rule introduces a zero
tangent for the coefficient of `x`. Multiplying that zero by infinity
produces NaN. Replacing the whole derivative by `2*x+2` gives infinity.

The real polynomial identity holds. Its use as a floating-point rewrite
needs a hypothesis. The tangent computes a floating-point evaluation of
the formal derivative. It makes no claim about differentiability of a
rounded executable.

## Replay

From the repository root with the [locked toolchain](../../../docs/development.md),
run the direct interpretation first. It works independently of the parser.

```sh
lab=experiments/specialization
out=build/specialization/algebra
mkdir -p "$out"
uv run --locked --offline mojo build -O3 --fp-mode contract=off \
    "$lab/algebra/direct.mojo" -o "$out/direct"
"$out/direct" -1 0 -0 3 -0.9999999999999998 1e308 inf -inf nan
```

The [direct client](direct.mojo) checks the generated source during
compilation. At runtime it compares the numeric and dual values against
handwritten arithmetic and tests the derivative on finite and exceptional
inputs. Now compare the compiled strings against both direct results.

```sh
uv run --locked --offline mojo build -O3 --fp-mode contract=off -I "$lab" \
    "$lab/algebra/bridge.mojo" -o "$out/bridge"
"$out/bridge" -1 0 -0 3 -0.9999999999999998 1e308 inf -inf nan
```

Both checks passed for these runtime arguments on Apple M4 Pro with Mojo
1.3.0rc1 (`14506857`). Comparisons use bits except that any NaN matches a
NaN. At 3, expect 16 and 8. At positive infinity, expect infinity and NaN.

Inspect the exported functions separately from the command-line clients.

```sh
for m in direct bridge; do
    uv run --locked --offline mojo build -O3 --fp-mode contract=off -I "$lab" \
        --emit asm "$lab/algebra/$m.mojo" -o "$out/$m.s"
done
uv run --locked --offline mojo build -O3 --fp-mode contract=off -I "$lab" \
    --emit llvm "$lab/algebra/bridge.mojo" -o "$out/bridge.ll"
grep -A7 -E '^_(handwritten|numeric|discard_tangent|tangent|parsed_value|parsed_slope):' "$out"/*.s
```

| Exported arm64 functions | Observed assembly, including return |
| --- | --- |
| `handwritten`, `numeric`, `discard_tangent`, `parsed_value` | Identical six instructions |
| `tangent`, `parsed_slope` | Identical seven instructions, including multiplication by zero |

No calls or loads remained in those functions. The direct and parsed
versions of each computation also had matching LLVM instruction sequences.
This establishes a code shape for one example on one toolchain. The
examples share a compiler, and neither timing nor general equivalence
follows from these observations.

## Where the representation stops

The direct path gets its program structure from Mojo source. Giving a
generic function a new interpretation says little about how to specialize
an ordinary runtime interpreter. The bridge brings parsing back into the
picture, but its source is still known during compilation.

The printer duplicates repeated subexpressions. Repeatedly replacing a
value by its square would double its printed occurrences at every step.
And an ordinary operation taking two evaluated arguments cannot express
a conditional that skips one of them. To study sharing, branches and
recursion, keep the explicit program representation alongside this one.
