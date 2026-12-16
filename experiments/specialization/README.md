# How much of an interpreter can Mojo eliminate?

**Completed** with Mojo 1.3.0rc1 (`14506857`) on Apple silicon.

[All investigations](../README.md) · [Measurements](results.md) · [Mathematical model](model.md) · [Chapter outline](../../README.md)

Consider our first program again.

```text
def fib(x)
    if x < 3 then
        1
    else
        fib(x-1) + fib(x-2);
```

We have left out the 10. Can we compile this definition by specializing
an interpreter, then supply 10 or 11 to the resulting native function?

**Yes.** In the generated Fibonacci code we found a comparison, a branch,
arithmetic and two direct calls on the recursive path. The parser, node
lookups and interpreter dispatch had disappeared. The key choice was
to let Mojo know **where the interpreter is in the program** while leaving
the value of `x` unknown.

## Try it

From the repository root after [setup](../../docs/development.md), build
[our first program](fib.mojo) once.

```sh
lab=experiments/specialization
out=build/specialization
mkdir -p "$out"
uv run --locked --offline mojo build -j 2 -O3 --fp-mode contract=off \
    -I "$lab" "$lab/fib.mojo" -o "$out/fib"
"$out/fib" 10
"$out/fib" 11
```

Expect `fib(10) = 55.0` and `fib(11) = 89.0`. Inside that file,
`comptime fib = specialize[SOURCE]` gives a name to a function we can
call with a runtime argument. The demo keeps an interpreter in the same
executable to check each answer. To see what remains in the specialized
function alone, try a smaller program.

```sh
lab=experiments/specialization
out=build/specialization
mkdir -p "$out"
uv run --locked --offline mojo build -j 2 -O3 --fp-mode contract=off \
    -I "$lab" "$lab/inspect.mojo" -o "$out/square"
"$out/square" 4
"$out/square" nodes
"$out/square" llvm
"$out/square" asm
"$out/square" control > "$out/control.s"
```

The [inspector](inspect.mojo) defaults to `def square(x) x * x;`.
Both versions return 16. The parser gives each occurrence of `x` its own
node. Read the last line as “node 2 multiplies nodes 0 and 1.”

```text
roots [2]
0 argument
1 argument
2 * 0 1
```

In `llvm` look for `fmul double`. On our machine `asm` gives this entire
instruction sequence.

```asm
fmul    d0, d0, d0
ret
```

Now open `build/specialization/control.s` and search for `_Dynamic`.
The control calls the evaluator with a program we already parsed at
compile time. It still has to discover what node to visit next.

The inspector uses Mojo's `std.compile.compile_info` to request code for
one function during the build. The executable prints that code on request.
For a separate check on what actually ran, the [measurement harness](measure.py)
disassembles the libraries it timed.

## One evaluator, three ways to find a child

Open [engine.mojo](engine.mojo) at `_eval`. A cursor answers two questions.
Which node is here? What value do we get if we follow one of its edges
with this input? The arithmetic, binding of arguments and selection of
a conditional arm live in one ordinary Mojo function.

| Cursor | How it answers the second question |
| --- | --- |
| `_Dynamic` | Read an index, fetch the node and call the evaluator. Both `interpret` and `frozen` use it. |
| `_Static` | Compute the destination during compilation. Call the evaluator with that position in the cursor's type. |
| [`_Registers`](postorder.mojo) | Walk a straight-line expression in postorder. Read the earlier slot where the child's result was stored. |

In the static cursor, the program and node index are Mojo parameters.
The cursor needs no runtime fields. We still write ordinary `if` statements
in `_eval`. The compiler can see which node kind they test. It can remove
the unneeded cases and often inline the rest. We helped by exposing the
edges and deciding when to follow them. The optimizer decided which
calls, loads and branches to keep.

Mojo can ask about an edge while elaborating a case that will never run.
A number, for instance, has no children. `_target` marks missing edges
with `-1` and the static cursor handles that case before constructing a
new cursor. This matters even in a well-formed program.

The postorder cursor exploits one more fact. Each child in a straight-line
expression has already been evaluated at the same input. Now each node can
carry just its own instruction as a parameter. A conditional may skip a
subtree, and a function call may change the input. This cursor explicitly
rejects both. On our largest expression the change cut median build time
from [5.98 to 2.78 seconds](results.md#change-only-the-source-size).

## Where does the recursion go?

Give the inspector the program itself on the build command line.

```sh
lab=experiments/specialization
out=build/specialization
mkdir -p "$out"
uv run --locked --offline mojo build -j 2 -O3 --fp-mode contract=off \
    -D 'PROGRAM=def fib(x) if x<3 then 1 else fib(x-1)+fib(x-2);' \
    -D OUTLINE=true -I "$lab" "$lab/inspect.mojo" -o "$out/recursive"
"$out/recursive" nodes
"$out/recursive" 10
"$out/recursive" llvm
```

Node 13 is the conditional at the root. Nodes 7 and 11 both say
`call body 13`. They differ in how they compute the new argument.
The call graph has a cycle even though each expression tree is finite.

`OUTLINE=true` asks Mojo to keep one shared body for each called
definition. Find the two calls back to that body in the LLVM IR. Try
rebuilding without the flag. We found three copies of the Fibonacci
computation in the [isolated native library](results.md#look-at-every-instruction).
Both versions finish compiling before we choose an input.

This [source fragment](frontend/README.md#source-fragment) accepts one or
more unary definitions. It supports forward and mutual calls. The host
calls the first definition. Use small, trusted programs and inputs for
which they terminate. There is no recursion limit in the evaluator.

## Can removing interpretation change which branch runs?

Try this program at $x=-1-5\cdot 2^{-29}$.

```sh
lab=experiments/specialization
out=build/specialization
mkdir -p "$out"
program='def f(x) if x*x+2*x+1 then 7 else 9;'
for policy in off fast; do
    uv run --locked --offline mojo build -j 2 -O3 --fp-mode "contract=$policy" \
        -I "$lab" -D "PROGRAM=$program" "$lab/inspect.mojo" -o "$out/$policy"
    "$out/$policy" -1.0000000093132257
done
```

```text
frozen: 9.0 specialized: 9.0
frozen: 9.0 specialized: 7.0
```

With contraction permitted, the specialized computation fused a multiply
and an add. One rounding changed a zero to $2^{-53}$. The condition
tests whether the result differs from zero. Look for `fmadd` in
`"$out/fast" asm` and compare it with `"$out/off" asm`.
[Work through the rounding](straight/README.md#a-difference-that-changes-the-answer)
to see why that last bit matters. It predicts a whole interval.
[We checked every one of its 13,898,700 binary64 inputs](straight/README.md#how-many-inputs-change-the-branch)
and the neighbors just outside. The selected arm changed throughout the
interval and agreed at both neighbors.

`contract=fast` is the default of this build. It permits fusion without
requiring it. We use `contract=off` throughout the comparisons that expect
separate rounding. Both paths need to agree on the arithmetic before we
can ask whether they agree on every result.

## What have we established?

The [first Futamura projection](../../docs/vision.md#5-two-ways-to-build-a-compiler)
suggests looking for a residual program $I_p$ satisfying $I_p(x)=I(p,x)$.
Even the frozen interpreter could satisfy this equation. It tells us which
answers to expect. We need to inspect the code to find out whether the
node lookups disappeared.

We designed the interpreter for specialization and chose explicitly what
the compiler should know. We have no general partial evaluator for
arbitrary Mojo programs.

* [A Lean proof](model.md) establishes equivalence of finite evaluations
  for a model of resolved programs, including recursion. The model assumes
  the same arithmetic on both sides. It stops short of the Mojo source
  and the native code.
* [The source tests](check.py) compare 27 programs with independent Python
  calculations at `-O0` and `-O3`. Per level, 3,472 program/input pairs
  exercise four paths, plus 1,128 postorder checks. Of the 27 programs,
  12 come from a seeded generator that builds source and meaning together.
  The tests compare bits including signed zero, treating NaNs as one class.
  They include a conditional whose unchosen arm would recurse forever.
* [Measurements](results.md) compare code, data, build cost and execution
  separately. Seven of eight static programs had the same machine code as
  their handwritten counterparts. We have yet to build the explicit MLIR
  compiler that will give us a third comparison.

## Follow a different question

| Question | Investigation |
| --- | --- |
| Can one parser serve both stages? | [Borrow text, own nodes and check decimal rounding](frontend/README.md) |
| What do unrolling and inlining each contribute? | [An instruction tape and a controlled comparison](straight/README.md) |
| Can a computed string become inline MLIR? | [Two working templates and three rejections](straight/README.md#how-much-mlir-can-we-write-inline) |
| Can the result of differentiation become input to the compiler? | [Numbers, dual numbers and generated source](algebra/README.md) |
| Can the number of loop iterations stay unknown? | [Simultaneous updates and a broken Fibonacci recurrence](loops/README.md) |

## What should we carry into the book?

In Chapter 1, follow a name through a short-lived view of the text and
keep a byte offset for a useful error. In Chapter 2, give a child a stable
node number and explain why the callee of `fib(x-1)` is a different kind
of reference. In Chapter 3, trace `fib(3)` with an ordinary interpreter.
Give the reader a chance to notice which work depends only on the program.

Save the cursor abstraction for Chapters 15–17. Begin by freezing the
program and asking why the interpreter is still there. When we reach
floating-point optimization, bring back the program that returned 9 and 7.
It gives us a concrete reason to state our language's arithmetic contract
before comparing the two compilers.

Follow these ideas in the [lexer](../../book/01-lexer.md),
[parser](../../book/02-parser.md) and [interpreter](../../book/03-interpreter.md).
The [parser tests](../../tests/test_parser.mojo) retain the boundary at
the least subnormal value. The [interpreter tests](../../tests/test_interpreter.mojo)
take the polynomial above and check the branch selected by separate rounding.
This experiment retains its own unary grammar and staged evaluator so that
its measurements can still be reproduced. A useful next comparison would
give the explicit compiler the same resolved program, inputs and rounding
policy, then ask how each compiler chooses which function bodies to share.

## Repeat the checks

From the repository root after [setup](../../docs/development.md), run

```sh
uv run --locked --offline python experiments/specialization/replay.py
```

Expect `Replay passed.` at the end. [The script](replay.py) runs the
examples, parser and literal checks, differential tests, inline MLIR
probes, rounding sweep, arithmetic interpretations and loops. Some checks
concern the specific Apple arm64 code shapes we observed. Other targets
may differ. Files under `build/specialization/` are disposable. The
[cost study](results.md#reproduce-the-comparison) and
[Lean proof](model.md#check-the-proof) have separate commands.

The original proposal is at `1841118`, the locked toolchain at `cb877ec`
and the executable checks at `af914d9`. See
[the measurement setup](results.md#reproduce-the-comparison) for the host
and compiler versions.

## Further reading

* [Futamura's original paper](https://fi.ftmr.info/PE-Museum/PE-Original-English1971.pdf)
  asks how an interpreter can give us compiled code.
  [Jones, Gomard and Sestoft](https://raspi.itu.dk/people/sestoft/pebook/pebook.html)
  develop the distinction between static and dynamic information.
* [Fallin and Bernstein, section 3](https://cfallin.org/pubs/pldi2025_weval.pdf)
  use a bytecode position to distinguish contexts in an analysis of
  compiler IR. Our node number plays a related role in Mojo's
  [parameterization](https://mojolang.org/docs/manual/parameters/).
  Here the distinction is expressed in the interpreter's types.
* [Mojo's compile-time evaluation guide](https://mojolang.org/docs/manual/metaprogramming/comptime-evaluation/)
  explains how ordinary functions can run during compilation. Try following
  the call to `parse` in `specialize`, then the call to `_eval`. Where does
  the first runtime value enter?
