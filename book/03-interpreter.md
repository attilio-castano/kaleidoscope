# 3. Which expressions run?

[Previous · Parsing](02-parser.md) · [Language reference](language.md) · [Mojo source](../src/kaleidoscope/interpreter.mojo)

At the end of Chapter 2 we left a seven waiting for us. Can we reach it
without getting lost in the other branch?

<!-- run:choice -->

```text
def forever(x) forever(x);
if 1 then 7 else forever(0);
```

<!-- /run -->

The printer in [Chapter 2](02-parser.md#what-can-a-tree-mean) visited
every child. Imagine trying to do that here before choosing an answer.
We'd keep entering `forever`. The interpreter gets its seven by leaving
one expression entirely alone.

## A choice

Build our [client](../examples/run.mojo) once. Then we can give it a
succession of programs without invoking the Mojo compiler again.

```sh
mkdir -p build
uv run --locked mojo build --fp-mode contract=off -I src examples/run.mojo -o build/kaleidoscope
./build/kaleidoscope 'def forever(x) forever(x); if 1 then 7 else forever(0);'
```

The client prints `7.0`. Open [the interpreter](../src/kaleidoscope/interpreter.mojo)
at `_eval`. Here's the choice it made.

```mojo
case .conditional(condition, yes, no):
    if _eval(p, condition, env) != 0:
        return _eval(p, yes, env)
    return _eval(p, no, env)
```

A comparison returns one or zero. Any number different from zero counts
as true. A conditional evaluates its condition and then exactly one arm.
A call evaluates every argument before entering the body. If we wrote
`choose(1, 7, forever(0))` as an ordinary call, we'd never even reach
the body of `choose`.

Now remove the definition of the function in the unselected arm.

```sh
./build/kaleidoscope 'if 1 then 7 else missing(0);'
```

```text
line 1, byte 17: undefined function 'missing'
if 1 then 7 else missing(0);
                 ^
```

We checked both arms for meaning before we executed either one.

This gives us two different questions. **Can we find the definition?**
We ask that of every call in the program. **Will we enter the definition?**
We can answer that one as we run.

There is a way back to our [commuting square](02-parser.md#the-universal-property).
For a conditional, imagine giving the parent three *computations it can
start* instead of three finished numbers. It can run the first, inspect
the answer and start just one of the others. The choice of what travels
up the tree matters.

## What does a name mean?

Consider a smaller program.

```text
def difference(x y) x - y;
difference(10, 3);
```

When we reach `x - y` we need two things. We need to know which parameter
each name refers to, and we need the values supplied for this particular
call. We can answer the first question once. The second answer may change
with every call.

<!-- run:slots -->

<!-- /run -->

The [resolver](../src/kaleidoscope/resolution.mojo) builds a table indexed
by expression number. Here is the whole table for this program.

| Number | Expression | Target |
| --- | --- | --- |
| 0 | `x` | Parameter slot 0 |
| 1 | `y` | Parameter slot 1 |
| 2 | `#0 - #1` | Unused |
| 3 | `10` | Unused |
| 4 | `3` | Unused |
| 5 | `difference(#3, #4)` | Function 0 |

How can we tell whether zero means a function or a parameter? Look at
the expression that asked the question. A bare name looks up a parameter
in the current definition. A call looks up a function in the whole program.
We use `-1` for unused entries and never consult them.

The parser collected all the definitions before we began resolving names.
That means two functions can refer to each other. Try writing one function
that asks whether a number is even by asking another whether its predecessor
is odd. Give each a base case at zero.

The resolver also checks for repeated declarations, checks argument counts
and verifies that child references stay inside their body and precede their
parent. For this small language a scan of the definitions is enough to find
a name. If our programs grow, we can change the lookup strategy without
changing the evaluator.

After `resolve(parse(source))`, the `Resolved` value owns both the program
and its table. Treat them as a pair. If you change the syntax, resolve it
again. The table belongs to that particular numbering of those expressions.

## An environment

The call to `difference` creates a list of values.

```text
slot       0       1
value     10.0    3.0
```

We call this list an **environment**. Together with the resolved program
and an expression number, it tells us enough to start evaluating.

<!-- run:environment -->

<!-- /run -->

Follow the two arguments into the tree. Change either value. The name
`x` always leads to slot zero, whatever number you find there.

Open [interpreter.mojo](../src/kaleidoscope/interpreter.mojo) at `_eval`.
Here are its first three cases.

```mojo
case .number(value):
    return value
case .variable(_):
    return env[p.targets[i]]
case .binary(op, left, right):
    var a = _eval(p, left, env)
    var b = _eval(p, right, env)
    return _apply(op, a, b)
```

The underscore says we have no further use for the spelling. To evaluate
`#2` we read slot zero, read slot one and subtract. Value seven returns to
the caller.

There is a small piece of mathematics in this code. Write $\rho$ for
the environment and $[\![e]\!]_\rho$ for the result of
evaluating $e$. In the case of subtraction we have

$$
[\![e_1-e_2]\!]_\rho =
\operatorname{round}_{64}\big(
[\![e_1]\!]_\rho-[\![e_2]\!]_\rho
\big)
$$

for finite operands, when both computations return. Their order is explicit
in the Mojo code. The equation alone leaves that choice open.

## Whose environment?

A call is the first place we need two environments at once.

```mojo
case .call(_, arguments):
    var values = List[Float64]()
    for arg in arguments:
        values.append(_eval(p, arg, env))
    var body = p.program.functions[p.targets[i]].body
    return _eval(p, body, values)
```

Imagine `x` is three when we encounter `fib(x-1)`. We want the old value
of `x` while we compute the argument. Then we want a new `x` equal to two
while we evaluate the body. When we come back to compute `fib(x-2)`,
which value of `x` should we use?

<!-- run:frames -->

<!-- /run -->

Each invocation owns its list of new values and lends it to the next
invocation. The caller's environment is still there when the recursive
call returns. This little division of ownership gives us the original
three precisely when we need it.

## One body, many calls

Now give our executable the program on the first page of the book.

```text
def fib(x)
    if x < 3 then
        1
    else
        fib(x-1) + fib(x-2);

fib(10);
```

```sh
./build/kaleidoscope
```

It prints `55.0`. The decimal point is a clue about our choice of
[arithmetic](language.md#meaning). We asked Mojo to keep multiplication
and addition separate with `--fp-mode contract=off`. We'll return to
that choice when we [specialize the interpreter](../experiments/specialization/README.md).

Change the final literal to three.

```sh
./build/kaleidoscope 'def fib(x) if x < 3 then 1 else fib(x-1) + fib(x-2); fib(3);'
```

The answer is `2.0`. The root of the function body is still `#13`,
just where we left it in [Chapter 2](02-parser.md#how-can-a-finite-tree-contain-recursion).
How many times did we enter it?

<!-- run:calls -->

```text
fib(3)    #13     3 < 3 is false   choose #12
  fib(2)  #13     2 < 3 is true    choose #3    → 1
  fib(1)  #13     1 < 3 is true    choose #3    → 1
          #12     1 + 1                         → 2
```

<!-- /run -->

Press play to follow the blue argument down and the orange result back up.
The left drawing groups the argument expressions inside their calls.
On the right, every circle is a fresh visit to `#13`. Drag the input
to ten to see the whole computation.

At three, the same expression number appears three times with three different
environments. Now count calls instead of additions. Each base case
makes one call counting itself. Each larger input contributes one plus
the counts for its two children. From one through ten we get

```text
1  1  3  5  9  15  25  41  67  109
```

Four occurrences of a word. Three places to make a call. A hundred and
nine actual invocations for `fib(10)`.

## How often did we add?

One `+` at byte 65. One addition at `#12`. If we enter `#13` a
hundred and nine times, how often do we reach the addition?

<!-- plus -->

Each blue branch point in the opening picture was a visit to `#12`.
Each of the 55 leaves returned one. Every addition combines two
answers into one, so getting from 55 answers down to one took 54
additions. Pick any of them and follow its return to the caller.

Now follow the left calls down to `fib(4)`. You'll find two
additions there. Go one call deeper, to `fib(3)`, and there's just one.

## Does grouping matter for addition?

Put a **new** `+` beside our call. In `x + fib(3)`, the outer addition
is the one we just wrote. The inner one is our old friend at `#12`.
Substitute the work it does and we get `x + (1 + 1)`. Can we move the
parentheses?

Try it first with `x` equal to four. Then keep the type `Float64`
and change the **value** to $2^{53}$, or $9{,}007{,}199{,}254{,}740{,}992$.
The comparison below asks whether our sum is larger than `x`.

<!-- run:advance -->

<!-- /run -->

At four, both trees choose seven. At $2^{53}$, `x + (1 + 1)` still
chooses seven, but `(x + 1) + 1` chooses nine. Somehow we added one
twice and got back the number we started with.

<details class="ev-proof">
<summary>Run the two trees in Mojo</summary>

```sh
./build/kaleidoscope 'def fib(x) if x < 3 then 1 else fib(x-1)+fib(x-2); def advance(x) if x < x + fib(3) then 7 else 9; advance(9007199254740992);'
./build/kaleidoscope 'def advance(x) if x < (x + 1) + 1 then 7 else 9; advance(9007199254740992);'
```

The answers are `7.0` and `9.0`.

</details>

## Where did the one go?

Try multiplying by two. Imagine a little machine that keeps just four
binary digits. Between eight and sixteen it can store every integer.
Double all those numbers. The very same digits now pick out every
*other* integer.

<!-- run:grid -->

```text
 8   9  10  11  12  13  14  15
16  18  20  22  24  26  28  30

    x − 1    x      x + 1    x + 2
      ●──────●────────┆────────●
```

<!-- /run -->

Our `Float64` keeps 53 significant binary digits. The first is a one
in this range. Each of the other 52 can be zero or one. So there are
$2^{52}$ points from $2^{52}$ up to, but excluding, $2^{53}$. One
point per integer. Double the interval and the gaps double with it.

Put your finger on the join, `x`. One step back takes you to `x − 1`.
One step forward takes you to `x + 2`. Where should `x + 1` go?

In a tie we choose the neighbour whose last stored bit is zero.
That's what *even* means on the ruler. Here the choice is `x`.
The parent in the tree receives `x` and tries to add one
again. It faces exactly the same tie. If the ones meet each other first,
they make a two, just enough to span the gap.

## Which square broke?

In [Chapter 2](02-parser.md#the-universal-property) we promised that
two routes would always agree. Did we just break that promise?

Follow blue across the top of each square and orange down the side.
In the first square we join `x` and the tree `1 + 1`, or read the two
children first. In the second we start with three numbers and choose
which pair to add first.

<!-- run:squares -->

At $x = 2^{53}$, both routes around the first square give `x + 2`.
In the second square, adding the last two numbers first gives `x + 2`.
Adding the first two first gives `x`.

<!-- /run -->

The first square says how to read **one tree**. It still commutes.
The second asks two different trees to give the same answer.
That's **associativity**. One disagreement settles the question.
We kept the numbers in the same order throughout.

## The shape of a sum

Change one digit. In `x + fib(3)`, make the three a four.
The two visits to [our plus sign](#plus) give us `(1 + 1) + 1`.
Put `x` back on the left. How many shapes can this sum take?

Changing `(a + b) + c` into `a + (b + c)`, or back again, is a
**rotation**. Any of the three pieces can itself be a tree.
Keep the leaves in order. Can you find a way home without retracing
a step?

<!-- run:rotate -->

Starting at D, one route goes D → E → A → B → C → D.

```text
D    x + ((1 + 1) + 1)
E    (x + (1 + 1)) + 1
A    ((x + 1) + 1) + 1
B    (x + 1) + (1 + 1)
C    x + (1 + (1 + 1))
```

<!-- /run -->

Could we have missed a tree? Split the four leaves at the root.
Leave one on the left and there are two ways to group the other
three. Leave one on the right and we get two more. Split them evenly
and there's just one way. Two, two and one. We've found them all.

Each tree has two edges joining additions, so each has just two
neighbours. The five rotations trace the boundary of a pentagon.
Fill it in and you have the **associahedron** for four inputs.

## What can the program observe?

<span id="pentagon"></span>
Keep $x = 2^{53}$. Our Fibonacci tree D adds three to `x`.
That's the other tie on [the number line](#where-did-the-one-go).
This time the neighbour whose last bit is zero is `x + 4`.

Now put the sum back inside our `if`. Start with the threshold `t`
equal to `x`. Pick D, then C, then B, then A. The additions that
round are marked in orange below the trees. When does the sum
change? When does the program stop returning seven?

<!-- run:observe -->

```text
if t < sum then 7 else 9

tree     sum      t = x    t = x + 2
 A        x         9          9
 B      x + 2       7          9
 C      x + 4       7          7
 D      x + 4       7          7
 E      x + 4       7          7
```

<!-- /run -->

From D to C only the tree changes. From C to B the sum changes too,
but we still get seven. From B to A even the branch changes.

Now move `t` to `x + 2`. Look at B and C again. **We can tell them
apart by changing the question.** For this input, replacing C with B
in the first test preserves the result. In the second test the very
same rewrite changes seven to nine.

<details class="ev-proof">
<summary>When can we forget the parentheses?</summary>

Take a set of labels and build finite binary trees with those labels
at the leaves. Reading off the leaves from left to right gives a
nonempty word. Suppose we have evaluated each tree. When is there a
function on words that gives the same answers?

<!-- run:factor -->

```text
trees  ──── evaluate ────→  answers
  │                           ↑
  │ read the leaves           ┆ ?
  ↓                           ┆
nonempty words ───────────────┘
```

<!-- /run -->

Here we set the threshold back to `x`. At $x = 2^{53}$ there
is nowhere to send the word `x 1 1 1` that would agree with all
five sums. At the next representable value of `x` the sums still
disagree, but all five branches agree. That's enough to give this
word a single branch. When does the construction work for every word?

**Exactly when every rotation preserves the answer**, including
rotations deep inside a larger tree. Necessity follows because a
rotation leaves the word alone.

For sufficiency, pick a way to put all the parentheses back. Whenever
the left child of the root is a sum, turn `(a + b) + c` into
`a + (b + c)`. The left child loses at least one leaf at each step.
Once it's a single leaf, repeat on the smaller tree to its right.
We end up with the same fully right-associated tree for every
bracketing of our word.

Evaluate that tree. Our hypothesis says that we got the original
answer. And the function is unique because every nonempty word comes
from a tree.

If labels range over all elements of a set with a binary operation,
the three-leaf case already forces associativity. Conversely,
associativity makes every local rotation invisible, and using equal
values in the surrounding operations preserves equality. This is how
the free semigroup on the labels emerges from the free binary algebra.

</details>

You can [run all five trees in Mojo](../experiments/reassociation/README.md#run-the-diagram).
In the [longer investigation](passage/index.html) we change the four
leaves. Two trees give the exact answer. Can you get from one to the
other and stay exact all the way? [Try the two routes](passage/index.html#paths).

## Keep the interpreter

We began by asking how a program acquires a meaning. We now have
an interpreter that gives it one. In [Part II](../index.html#part-2)
we'll turn the same program into instructions. Keep the interpreter
beside you. It gives us something to compare the instructions against.

<details class="ev-proof">
<summary>Try more than one input</summary>

The [interpreter tests](../tests/test_interpreter.mojo) use `call` to
run a named function several times after a single parse and resolution.
The [resolution tests](../tests/test_resolution.mojo) let you inspect
what was known before the first argument arrived.

The implementation is meant for small examples. Deep trees and recursive
calls use the host stack. A divergent call such as `forever(0)` on its own
can exhaust it. Keep the example above in its unselected arm.

</details>

Return to [the plus sign on the first page](../index.html#plus).
One byte, one token, one node, 54 additions. In
[Part IV](../index.html#part-4) we'll give Mojo the definition of
`fib` and leave the input blank. How much of the interpreter can
disappear before we supply `x`?

And when we change the program, what exactly have we promised to
preserve?

[Continue to the compiler outline](../README.md#part-ii--building-a-compiler)
