# A fixed rule with a runtime stopping time

What is the first positive Fibonacci number at least 100? A compiler can
know how to take one step long before it knows where to stop.

In [recurrence.mojo](recurrence.mojo) a program consists of two simultaneous
linear assignments, encoded by the rows of a matrix. The interpreter starts
with $(a,b)=(0,1)$ and applies the matrix while $b<t$. It returns $b$.
Only the threshold $t$ comes from the command line.

| Rule | Next state | Result at 100 |
| --- | --- | --- |
| Fibonacci | $(b,a+b)$ | 144 |
| Pell | $(b,a+2b)$ | 169 |
| Broken Fibonacci | Assign `a = b`, then `b = a + b` | 128 |

The broken version doubles the old `b` because both operands refer to it.
The interpreter computes both rows from the same old state, then commits
the new pair. In the handwritten versions a temporary preserves the old
`a`. These implementations agree by induction on the number of steps.

For the two valid rules, $0 \le a \le b$ holds initially and survives
every step. After the first step, $a$ is positive and $b$ strictly
increases on each subsequent step, so the search terminates. Each step
starts with $b<t$ and produces at most $3b$. A `UInt32` threshold and
`UInt64` registers therefore suffice without overflow. Arbitrary matrices
have no such guarantee. The client supplies only these two rules.

## What survived compilation?

Each client has the same no-inline boundary. `runtime` takes a rule as
ordinary data, `literal_fib` supplies a fixed matrix to the same `run`,
and `staged_fib` binds that matrix as a Mojo parameter before materializing
it for `run`. The interpreter has one ordinary `while` and no compile-time
loop.

On Apple M4 Pro with Mojo 1.3.0rc1 (`14506857`) at `-O3` we observed one
backward branch in each client. The assembly for the literal, staged
and handwritten Fibonacci implementations matched up to local label
names. Staged and handwritten Pell matched too.

| Function | Arithmetic in the arm64 loop |
| --- | --- |
| `runtime` | Two `mul` and two `madd` instructions |
| `literal_fib`, `staged_fib`, `handwritten_fib` | One `add` |
| `staged_pell`, `handwritten_pell` | One `add` with a shifted operand |
| `wrong_fib` | One left shift |

In the emitted LLVM IR the valid loops have two `phi` nodes carrying the
state. The broken one has just one. With `-O0`, both fixed Fibonacci paths
still call the general interpreter, which calls the matrix step. In this
example a literal suffices with optimization, and making the matrix a
parameter alone gives no guarantee of eliminating it.

This is a separate model of loop-carried state. The source language has
gained no syntax for loops or assignment.

## Replay

From the repository root after [setup](../../../docs/development.md),
build once and supply several thresholds.

```sh
src=experiments/specialization/loops/recurrence.mojo
out=build/specialization/loops
mkdir -p "$out"
uv run --locked --offline mojo build -j 2 -O3 --fp-mode contract=off "$src" -o "$out/recurrence"
"$out/recurrence" 0 1 2 3 5 10 100 1000 4294967295
uv run --locked --offline mojo build -j 2 -O3 --fp-mode contract=off --emit asm "$src" -o "$out/recurrence.s"
uv run --locked --offline mojo build -j 2 -O3 --fp-mode contract=off --emit llvm "$src" -o "$out/recurrence.ll"
uv run --locked --offline mojo build -j 2 -O0 --fp-mode contract=off --emit llvm "$src" -o "$out/debug.ll"
```

The client checks both rules against handwritten loops. Here is an
additional check by table lookup. Include both endpoints and the neighbors
of every representable transition for all three sequences.

```sh
python3 - <<'PY'
from bisect import bisect_left
from subprocess import check_output

limit = 2**32 - 1

def terms(k):
    a, b = 0, 1
    yield b
    while b < limit:
        a, b = b, a + k * b
        yield b

tables = list(terms(1)), list(terms(2)), [2**i for i in range(33)]
points = {0, limit}
for table in tables:
    for n in table:
        points.update(t for t in (n-1, n, n+1) if 0 <= t <= limit)
args = ["build/specialization/loops/recurrence", *map(str, sorted(points))]
rows = check_output(args, text=True, timeout=10).splitlines()[1:]
actual = [list(map(int, row.split())) for row in rows]
expected = [[t] + [s[bisect_left(s, t)] for s in tables] for t in sorted(points)]
assert actual == expected
print(len(actual), sum(f != w for t, f, p, w in actual))
PY
```

All 283 sampled thresholds agreed with the tables. Of those, 277
distinguished the broken update from Fibonacci.
