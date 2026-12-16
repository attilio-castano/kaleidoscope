# 3. Which expressions run?

[Previous · Parsing](02-parser.md) · [Language reference](language.md) · [Mojo source](../src/kaleidoscope/interpreter.mojo)

In our first chapter we found the name `fib` four times. One occurrence
introduces a definition. The other three appear in calls. How many calls
will we actually make?

```text
def fib(x)
    if x < 3 then
        1
    else
        fib(x-1) + fib(x-2);

fib(10);
```

Run it. We'll build our [client](../examples/run.mojo) once so we can give
it a succession of programs without invoking the Mojo compiler again.

```sh
mkdir -p build
uv run --locked mojo build --fp-mode contract=off -I src examples/run.mojo -o build/kaleidoscope
./build/kaleidoscope
```

```text
55.0
```

We've reached the answer on the first page of the book. The decimal point
is a little clue about the [arithmetic](language.md#meaning) we chose.
The flag asks Mojo to keep multiplication and addition separate. We'll
return to why that matters when we [specialize the interpreter](../experiments/specialization/README.md).

This executable contains our interpreter. It can read a program that we
hadn't thought of when we built it. Try changing the final argument to three.

```sh
./build/kaleidoscope 'def fib(x) if x < 3 then 1 else fib(x-1) + fib(x-2); fib(3);'
```

We get `2.0`. Let's find out what we just asked our computer to do.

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

Each invocation owns its list of new values and lends it to the next
invocation. The caller's environment is still there when the recursive
call returns. This little division of ownership gives us the original
three precisely when we need it.

## A choice

Here is a program that invites disaster.

```sh
./build/kaleidoscope 'def forever(x) forever(x); if 1 then 7 else forever(0);'
```

What would happen if we evaluated all three children of the conditional
before deciding which result to return?

Our interpreter prints `7.0`. The last case we need to understand is

```mojo
case .conditional(condition, yes, no):
    if _eval(p, condition, env) != 0:
        return _eval(p, yes, env)
    return _eval(p, no, env)
```

A comparison returns one or zero. Any number different from zero counts
as true. A conditional evaluates its condition and then exactly one arm.
A call evaluates every argument before entering the body. A function with
three ordinary parameters would have a hard time implementing our `if`.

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

## Three calls, one body

Return to the numbered tree from [Chapter 2](02-parser.md). The root of
the body is `#13`. Change only the final literal from ten to three.

```text
fib(3)    #13     3 < 3 is false   choose #12
  fib(2)  #13     2 < 3 is true    choose #3    → 1
  fib(1)  #13     1 < 3 is true    choose #3    → 1
          #12     1 + 1                         → 2
```

The same expression number appears three times with three different
environments. Now count calls instead of additions. Each base case
makes one call counting itself. Each larger input contributes one plus
the counts for its two children. From one through ten we get

```text
1  1  3  5  9  15  25  41  67  109
```

Four occurrences of a word. Three places to make a call. A hundred and
nine actual invocations for `fib(10)`.

## Does grouping matter for addition?

The two leaves of `fib(3)` are ones. Substitute the arithmetic it performs
into `x + fib(3)`, giving `x + (1 + 1)`. Can we move the parentheses?

Compare the following two programs. Both pass the same value to
`advance`. Its type is `Float64` and its value is $2^{53}$,
or $9{,}007{,}199{,}254{,}740{,}992$.

```sh
./build/kaleidoscope 'def fib(x) if x < 3 then 1 else fib(x-1)+fib(x-2); def advance(x) if x < x + fib(3) then 7 else 9; advance(9007199254740992);'
./build/kaleidoscope 'def advance(x) if x < (x + 1) + 1 then 7 else 9; advance(9007199254740992);'
```

The answers are `7.0` and `9.0`. Find the next representable number above
our argument.

```text
9007199254740992          9007199254740994
       ●────────────┬────────────●
             halfway (+1)
```

Adding two takes us exactly to the next number. Adding one lands halfway.
The tie breaks toward the even last significand bit, which here takes us
back to where we started. Add one again and we face the same tie.

We have changed which branch runs by changing the shape of a tree.

## One more summand

Change the three in `x + fib(3)` to a four. Now follow the two additions
inside `fib(4)`. What tree have we just built?

In [The shape of a sum](passage/README.md), you can watch the calls turn
into additions, drag an edge of the tree and discover a pentagon.
In **Spacing**, follow a single point as a grid of eight numbers doubles
in width. Where the first two rows meet, 16 has neighbours 15 and 18.
Find that same pattern at $2^{53}$ in `Float64`. Open
`book/passage/index.html` in a browser from your checkout.

Two of the trees in the last experiment give the exact answer. Can you
get from one to the other, keeping the answer exact at every step?
You can also [reproduce the five computations](../experiments/reassociation/README.md#run-the-diagram)
using the executable you just built.

## Keep the interpreter

You can also supply the input from Mojo. The [interpreter tests](../tests/test_interpreter.mojo)
use `call` to run a named function several times after a single parse and
resolution. The [resolution tests](../tests/test_resolution.mojo) let you
inspect what was known before the first argument arrived.

The implementation is meant for small examples. Deep trees and recursive
calls use the host stack. A divergent call such as `forever(0)` on its own
can exhaust it. Keep the example above in its unselected arm.

Look again at `#13`. We'll need to compare `x` with three each time we
run the function. Must we also look up the number of the expression that
performs the comparison each time?

In Part II we'll begin turning expressions into instructions. In Part IV
we'll return to this very interpreter and ask how much work Mojo can do
before we even supply `x`.

[Continue to the compiler outline](../README.md#part-ii--building-a-compiler)
