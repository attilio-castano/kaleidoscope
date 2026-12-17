# 4. What can we do without knowing x?

[Previous · The interpreter](03-interpreter.md) · [Part II](part-ii.html) · [Mojo source](../src/kaleidoscope/mlir.mojo)

We know how to evaluate this expression.

```text
def advance(x) x + (1 + 1);
```

There's just one difficulty. Nobody has told us what `x` is.

Put a finger over the left leaf. What can we still do on the right?
And when we get back to the root, what could we put there in place of
an answer?

<!-- emit:walk -->

```text
       +                 %0 = arith.constant 1.0 : f64
      / \                %1 = arith.constant 1.0 : f64
     x   +               %2 = arith.addf %0, %1 : f64
        / \              %3 = arith.addf %x, %2 : f64
       1   1             return %3 : f64
```

<!-- /emit -->

Watch the two ones. We could add them now. For our first compiler,
let's do something a little more generous. Leave a record of *every*
addition, even the one we know how to do.

At the root we can write down an instruction to add the argument to
the result of the previous addition. We know which two things to add.
That's enough to finish writing the function.

## A program that writes a program

Try [our new client](../examples/emit.mojo) with the
[tools from Part I](../docs/development.md#set-up-the-toolchain).
The emitter is written in Mojo. You can run it before installing any
MLIR tools.

```sh
mkdir -p build
uv run --locked mojo build -I src examples/emit.mojo -o build/emit
./build/emit 'def advance(x) x + (1 + 1);'
```

The new part of the client fits in one line. Where we used to call
`evaluate` we call `emit_mlir`. Both accept the same resolved program.

```mojo
from kaleidoscope.syntax import parse
from kaleidoscope.resolution import resolve
from kaleidoscope.mlir import emit_mlir

def main() raises:
    var program = resolve(parse("def advance(x) x + (1 + 1);"))
    print(emit_mlir(program))
```

Here's the whole output.

```mlir
module {
  func.func @advance(%x: f64) -> f64 {
    %0 = arith.constant 1.0 : f64
    %1 = arith.constant 1.0 : f64
    %2 = arith.addf %0, %1 : f64
    %3 = arith.addf %x, %2 : f64
    return %3 : f64
  }
}
```

The interpreter would wait for a call. Our compiler has already
produced a little program in a second language.

We're using **MLIR**, short for Multi-Level Intermediate Representation.
It gives us a way to write programs using several vocabularies, called
*dialects*, together. Here [func](https://mlir.llvm.org/docs/Dialects/Func/)
gives us a function, its arguments and its return.
[arith](https://mlir.llvm.org/docs/Dialects/ArithOps/) gives us constants
and floating-point addition. The enclosing `module` holds our definitions.

Find `@advance`. The `@` gives us a name we can use to call this function.
Read `%x: f64` as “when you call me, give this place a 64-bit floating-point
value.” The arrow promises one such value in return.

Now cover the two lines that begin with `%2` and `%3`. Could you write
them back from the tree?

## A name for a future value

Think about `#12` in [the Fibonacci tree](02-parser.md#how-can-a-finite-tree-contain-recursion).
It was an address in our list of expressions. The interpreter went
there 54 times for `fib(10)`.

Here `%2` names the **result** of an operation. We can use that result
as often as we like. We give it a definition only once. This is
*static single assignment*, or **SSA**. The rule applies to the text
of the function. Call the same function twice and the two invocations
can give `%3` entirely different values.

Try a smaller example.

```sh
./build/emit 'def square(x) x * x;'
```

There are two leaves named `x`. How many arguments do we need?
How many instructions will we need to fetch them?

```mlir
module {
  func.func @square(%x: f64) -> f64 {
    %0 = arith.mulf %x, %x : f64
    return %0 : f64
  }
}
```

Both leaves refer to the same slot. We can use the argument twice
without emitting anything for either leaf. In `advance` we gave the
two literal ones separate names. Must we? We'll come back to that.

## Change what comes back

Open [mlir.mojo](../src/kaleidoscope/mlir.mojo) beside
[interpreter.mojo](../src/kaleidoscope/interpreter.mojo).
In Chapter 3 we wrote

```mojo
case .binary(op, left, right):
    var a = _eval(p, left, env)
    var b = _eval(p, right, env)
    return _apply(op, a, b)
```

Here is the corresponding case of `_Body.visit`.

```mojo
case .binary(op, left, right):
    var a = self.visit(p, left, parameters)
    var b = self.visit(p, right, parameters)
    return self.binary(op, a, b)
```

In the first piece of code `a` and `b` are numbers. In the second
they're strings like `"%x"` and `"%2"`. There's one more difference.
By the time the left child returns, it may have written several lines.
The right child has to start where the left child stopped.

Here's all the state we need for one function.

```mojo
struct _Body:
    var text: String
    var next: Int
```

And here's how we write a line.

```mojo
def emit(mut self, operation: String) -> String:
    var result = String("%", self.next)
    self.next += 1
    self.text.write("    ", result, " = ", operation, "\n")
    return result^
```

`mut self` lets the method change the body. The caret transfers
ownership of the name to the caller. We wrote the name into the text
and kept a copy to give to the parent.

Imagine starting the counter at zero again for the right child.
The moment both children write an instruction we'll have two definitions
of `%0`. Which one did the parent mean?

## Follow a use back to its definition

Pick an instruction. Find the values it uses above it. Then change
the input. Which lines have to be written again?

<!-- emit:desk -->

```text
def f(x) x * x + 1;

%x   argument                 3       4
%0   arith.mulf %x, %x        9      16
%1   arith.constant 1.0       1       1
%2   arith.addf %0, %1       10      17
```

<!-- /emit -->

Change `x * x + 1` to `x * (x + 1)`. Before supplying a value,
try to predict the last instruction. The position of a parenthesis
has changed which values meet there.

Try `x < 3`. Kaleidoscope promises a number, one or zero. The ordered
comparison `arith.cmpf olt` produces a single bit, `i1`. We use
`arith.uitofp` to read it as an unsigned integer and convert it to
`f64`. That little `u` matters. A one-bit signed integer with its bit
set would give us minus one.

One expression can require **zero, one or several** instructions.
This is why we keep our own counter.

<details class="ir-note">
<summary>Where did the decimal point go?</summary>

Try `x + 0.1` with the client. In the [parser](../src/kaleidoscope/syntax/parser.mojo)
we already rounded the literal to a `Float64`. Which value should we
hand to the next compiler?

For small nonnegative whole numbers we print a decimal with `.0`.
For the other values `_literal` uses `bitcast` to look at the very
same bits as an unsigned integer. MLIR can read `0x3fb999999999999a`
as the bits of an `f64` constant. No second conversion through an
approximate decimal spelling is needed.

</details>

## Ask a second reader

Write the module to a file. If you have
[mlir-opt](../docs/development.md#check-chapter-4) on your path,
ask it to read the file.

```sh
./build/emit > build/advance.mlir
mlir-opt build/advance.mlir
```

You may get different names back. Look for the two additions. Follow
each operand to its definition. Is it still the same computation?

Now change `%2` to `%8` **only where it is used** in the last
addition. Run `mlir-opt` again. This time it has to find a definition
that doesn't exist. Restore the original with `./build/emit > build/advance.mlir`.

For a more interesting mistake, change `addf` to `subf` in the last
addition. Both operands have the right type. Every use has a definition.
The verifier is perfectly happy. Who will tell us we've gone wrong?

## Can we make the square commute?

Keep the interpreter.

Across the top we compile the definition once. Down the left we give
the interpreter a value for `x`. On the right we supply that very
same value to the generated function. Should we arrive at the same
number?

<!-- emit:square -->

```text
advance(x)   ────── compile ─────▶   @advance
    │                                    │
    │ interpret at x                     │ run at x
    ▼                                    ▼
  answer            equal?             answer
```

With `x = 4` both routes give six. Reassociating only on the right
still gives six. With `x = 9007199254740992` the original returns
`9007199254740994` and the regrouped version returns `9007199254740992`.

<!-- /emit -->

Leave `x` at four and move the parentheses on the compiler side.
We're playing the part of an optimizer. We emitted a second function
from `(x + 1) + 1` and left the interpreter's source alone. Inspect
the generated function. Which addition now needs `%x`?

Now try $2^{53}$. There it is again, the gap we met on
[the number line](03-interpreter.md#where-did-the-one-go).

Both versions pass the verifier. Only one implements our source
on this input. Restore the original tree and the square closes again.

These are recorded runs of the Mojo interpreter and of the generated
MLIR lowered and executed with LLVM tools. You can
[reproduce them](../docs/development.md#check-chapter-4).
We'll take the machinery on the right apart in the next two chapters.
A single disagreement refutes a proposed compiler. Agreement on four
inputs leaves us with a proof to find.

<details class="ir-note">
<summary>What would we have to prove?</summary>

Keep just literals, parameters and binary arithmetic. Fix an input.
Assume each target operation implements the corresponding source operation,
including the rounding rule and a separate rounding at each node.
Use the [language's observations](language.md#meaning) for signed zero
and NaN. These assumptions about execution are part of the contract
we'll need to check as we lower the program.

Here is a stronger claim than equality at the root. Start the emitter
with any well-formed prefix of instructions, the arguments in scope and
a counter fresh for that prefix. Execute the extended list. **Every
old name keeps its value, and the name we return holds the interpreter's
answer for this subtree.**

A parameter already has its value. A constant defines a fresh name
with the literal's bits. At a binary node, apply the claim first to
the left child, then to the right. The second application tells us
that the left answer is still available. The new instruction can now
use both, and our assumption about arithmetic finishes the step.

This is the induction from [Chapter 2](02-parser.md#the-universal-property)
with a different choice of what travels up the tree. An expression
gives us a way to extend a body and return a name. To combine two such
ways we must say which goes first. Uniqueness of the walk alone
doesn't tell us whether the target arithmetic is faithful.

</details>

## A small workshop

Can we pass an answer straight into another call?

```text
def twice(x) x + x;
def four(x) twice(twice(x));
four(3);
```

Predict the body of `four`. Then run the emitter and the
[client we built in Chapter 3](03-interpreter.md#a-choice).

```sh
./build/emit 'def twice(x) x + x; def four(x) twice(twice(x)); four(3);'
./build/kaleidoscope 'def twice(x) x + x; def four(x) twice(twice(x)); four(3);'
```

Find the two `func.call` operations. Which result becomes the argument
of the second call? The final expression lives in a little function
called `@k.result`. A dot can't occur in a Kaleidoscope name, so we've
left the reader all the names they can spell.

Now write a test in [test_mlir.mojo](../tests/test_mlir.mojo) for
`def identity(x) x;`. How many lines should there be between the
function header and its closing brace? Run your test.

```sh
uv run --locked mojo run -I src tests/test_mlir.mojo
```

<details class="ir-note">
<summary>Compare your test</summary>

```mojo
def test_identity() raises:
    assert_equal(
        _emit("def identity(x) x;"),
        "module {\n  func.func @identity(%x: f64) -> f64 {\n    return %x : f64\n  }\n}",
    )
```

The argument already has a name. The only line we write is the return.

</details>

## The first instruction we can't write

Try the program we left running in our imagination in Chapter 3.

```sh
./build/emit 'def forever(x) forever(x);'
```

The compiler finishes. It can write a call without entering the
function. Now try

```sh
./build/emit 'def forever(x) forever(x); if 1 then 7 else forever(0);'
```

Our emitter stops at the `if`. Imagine visiting both arms and writing
all their instructions in a single straight line. We'd have to get
past the call to `forever` before we could choose seven. In Chapter 7
we'll give the program somewhere else to go.

First let's follow the addition a little further. We've written
`arith.addf` on a sheet of paper. What has to happen before a
processor can do it?

[Next · Lowering to LLVM](../index.html#part-2)
