# 2. Where does the multiplication belong?

[Previous · The lexer](01-lexer.md) · [Language reference](language.md) · [Mojo source](../src/kaleidoscope/syntax/parser.mojo)

The lexer left us `1 + 2 * 3`. Which operator gets the `2`?

<!-- tree:grouping -->

```text
1 + 2 * 3
```

```text
        +                   *
       / \                 / \
      1   *               +   3
         / \             / \
        2   3           1   2
```

Read each picture from the leaves up. On the left we get seven. On the
right we get nine.

<!-- /tree -->

Try covering one operator at a time in `1 + 2 * 3`. Both `1 + 2` and
`2 * 3` look complete. The trouble is that both want the two.
Our parser lets the multiplication have it. How do we tell the machine
to make that choice, and how do we ask it to choose differently?

## A tree you can print

Give each expression a number as we finish building it. That number
tells us where to find the expression in a list. Which expression
will be last?

<!-- tree:numbering -->

<!-- /tree -->

```sh
uv run --locked mojo run -I src examples/tree.mojo
```

Our [second client](../examples/tree.mojo) prints the result of
`parse("1 + 2 * 3;")`.

```text
#0 = 1.0
#1 = 2.0
#2 = 3.0
#3 = #1 * #2
#4 = #0 + #3
result = #4
```

Start at `#4`. The root is an addition. Its left child is `#0`, a number.
Follow `#3` to the multiplication. The first picture is hiding in that list.

Try to predict the five numbered lines for the other tree. Which number will we
give to the addition this time?

```sh
uv run --locked mojo run -I src examples/tree.mojo '(1 + 2) * 3;'
```

The addition is now `#2`. We have used the parentheses and then discarded
them. Once we know which expressions belong to which others, we can
afford to forget some details of the original text. This is one sense in
which a syntax tree is *abstract*.

## The definition suggests the data

A number can stand alone as an expression. So can the name of a variable.
To build a binary expression we need an operator **and two expressions**.
This last clause sends us back to the beginning of the definition.

We could try storing two entire expressions inside a binary expression.
How much space should Mojo set aside for one? It would need room for
two more, each of which might need room for two more.

Look at [the representation](../src/kaleidoscope/syntax/tree.mojo) we
chose. Here are the alternatives, omitting the printer.

```mojo
union Expr(Copyable, Writable):
    case number(Float64)
    case variable(Name)
    case binary(Operator, Int, Int)
    case call(Name, List[Int])
    case conditional(Int, Int, Int)
```

The program owns a list of expressions. An integer in this definition
points to a position in that list. We can now give a node a size without
knowing how deep its tree will be. If the list grows and moves to a larger
piece of memory, position three is still position three.

To build `1 + 2` in Mojo we can work directly with the library.

```mojo
var p = Program()
var a = p.append(.number(1))
var b = p.append(.number(2))
var sum = p.append(.binary(Operator.add(), a, b))
p.result = sum
```

This is an excerpt from [a test](../tests/test_parser.mojo). The leading
dot lets Mojo infer the type of a union case from the argument that
`append` expects. Try changing the operator in the test. Does our
hand-built program still print like the one we parsed?

We have an important convention. **Append children before their parent.**
Every child number will be smaller than the number of the node that
mentions it. This order is called *postorder*. It gives us a quick check
on the data and a way to see that repeatedly following children must end.

What about recursive functions? We'll come back to them in a moment.

## A parser with a stopping rule

Open [parser.mojo](../src/kaleidoscope/syntax/parser.mojo). The parser
keeps the list of tokens, a position in that list and a program under
construction. `current` peeks at the token, `take` consumes it if it
matches and `expect` reports a mistake if it doesn't. The end token
means we have something to peek at even after the final semicolon.

Start reading at `primary`. A primary expression can begin with a number,
a name, an opening parenthesis or `if`.

- A number becomes a `Float64`. We can finally forget whether the reader
  wrote `.5` or `0.50`.
- A name becomes an owned `String` together with its starting byte. A
  following `(` tells us to read a call and collect its argument numbers.
- After `(` we read a full expression and insist on `)`. The result is
  the number of the expression inside.
- After `if` we read three expressions, using `then` and `else` to tell
  where the first two stop. Each of these expressions gets its own tree.

What about the operators between primaries? Give every operator a
**precedence**, a number saying how tightly it holds its operands.

| Operators | Precedence |
| --- | ---: |
| `<` | 1 |
| `+`, `-` | 2 |
| `*`, `/` | 3 |

Now read `expression`. This is the complete loop in the parser.

```mojo
var left = self.primary()
while case .some(op) = _operator(self.current().text):
    if op.precedence() < minimum:
        break
    self.pos += 1
    var right = self.expression(op.precedence() + 1)
    left = self.program.append(.binary(op, left, right))
return left
```

The helper `_operator` returns an `Optional[Operator]`. The loop runs
while there is an operator to bind to `op`. It leaves the first unsuitable
token for its caller. This is *precedence climbing*.

The whole puzzle is in `minimum`. When we start an expression we accept
precedence one or higher. Once we've seen a plus sign, which operators
should be allowed to reach into its right operand?

Pause at the multiplication. It has precedence three, exactly the
minimum the recursive call will take. Follow the next call up to four.
No operator can clear that bar.

<!-- tree:climbing -->

| Call | What it reads | Where it stops |
| --- | --- | --- |
| `expression(1)` | `1 +` | asks for the right operand |
| `expression(3)` | `2 *` | asks for the right operand |
| `expression(4)` | `3` | at the semicolon, returns `#2` |
| back in `expression(3)` | builds `#1 * #2` | returns `#3` |
| back in `expression(1)` | builds `#0 + #3` | returns `#4` |

<!-- /tree -->

Try `8 - 3 - 2`. The second minus has precedence two. It fails the
minimum of three, so the first subtraction gets built before the second.
We have chosen *left associativity*. What would happen if you removed
`+ 1` from the recursive call? The right operand could take the second
minus. Compare `(8 - 3) - 2` with `8 - (3 - 2)`. The small change in our
parser changes the answer from three to seven.

## How can a finite tree contain recursion?

```sh
uv run --locked mojo run -I src examples/tree.mojo 'def fib(x) if x < 3 then 1 else fib(x-1) + fib(x-2); fib(10);'
```

Find these lines amid the output.

<!-- tree:recursion -->

```text
#6 = #4 - #5
#7 = fib(#6)
...
#13 = if #2 then #3 else #12
#14 = 10.0
#15 = fib(#14)
def fib(x) = #13
result = #15
```

<!-- /tree -->

The call at `#7` has just one child, the argument `#6`. The name `fib`
is a question we still need to answer. Which definition should run?
We will eventually reach `#13` by looking up that definition. We can
do this as many times as we like without adding a single node to the tree.

Remember the `+` at byte 65 in the indented program? On its left
we've finished building `fib(x-1)`. On its right we have `fib(x-2)`.
Watch the two calls become children of a single node.

<!-- plus -->

`#12 = #7 + #11`. The 65 was a position in the text. The 12 is a
position in a list of expressions. Put the whole program on one line,
as we did above. Which number changes?

The parser can even print `def f(x) missing(x);`. The call has the right
shape. In the next chapter we'll discover whether it has a meaning.

## Leave an operand out

```sh
uv run --locked mojo run -I src examples/tree.mojo 'def square(x) x * ;'
```

Which call to `expression` is still waiting for a primary? Follow the
asterisk into the recursive call and find the semicolon under the caret.

<!-- tree:operand -->

```text
line 1, byte 18: expected an expression after '*'
def square(x) x * ;
                  ^
```

<!-- /tree -->

The [parser tests](../tests/test_parser.mojo) compare printed trees,
check exact child positions and retain a program after the local string
that supplied its text has gone away. Run them with

```sh
uv run --locked mojo run -I src tests/test_parser.mojo
```

## What can a tree mean?

Put your finger on the multiplication in `1 + 2 * 3`. What should
come back from that branch?

Six, perhaps. But if you were counting operations you would say **one**.
A printer would hand back `(2.0 * 3.0)`. And the parser itself would
give you a little tree.

Keep the tree still. Change what travels up the branches.

<!-- tree:readings -->

<!-- /tree -->

Try the two trees with `x`. Give `x` the value two. One tree gives five,
the other gives six. Now count operations. What happened to the difference?

We can even ask for two answers on a single walk. Here's the binary case
from [a little Mojo client](../examples/interpretations.mojo).

```mojo
var a = read_tree(p, left)
var b = read_tree(p, right)
return Reading(
    String("(", a.spelling, " ", op, " ", b.spelling, ")"),
    1 + a.operations + b.operations,
)
```

```sh
uv run --locked mojo run -I src examples/interpretations.mojo 'x * x + 1;'
uv run --locked mojo run -I src examples/interpretations.mojo 'x * (x + 1);'
```

Each child returns a spelling and a count. The parent combines the two
spellings and adds one to the sum of the counts. How much freedom does
that leave us in deciding the answer at the root?

## The universal property

Imagine cutting the two branches just below the root. We have two
smaller trees and two ways to finish the calculation.

**Join first.** Put the branches back. Read the whole tree.

**Read first.** Read the two branches separately. Combine their answers
using the rule for the root.

Press play. Blue takes the first route, orange the second. In the
picture $T(X)$ is the collection of trees with names from $X$,
$D$ is the collection of possible answers and $h$ is the way we
read a tree. The little multiplication sign between two collections
means “take a pair.”

<!-- tree:square -->

```text
     two trees  ─────── join ───────▶  one tree
         │                                │
     read both                           read
         │                                │
         ▼                                ▼
    two answers ────── combine ─────▶  one answer
```

<!-- /tree -->

When both routes give the same answer for **every** pair of trees,
we say the square **commutes**. A single run checks one pair. Try
changing just the answer at the parent. Which route notices?

For a moment keep only finite trees built from numbers, variables and
binary operators. Forget byte offsets and expression numbers. Pick an
answer for every leaf and a rule for each operator that takes two answers
to one. There is **exactly one** way to read all the trees that respects
those choices.

We already know how to do it. Start at the leaves and work up. Could
two such readings ever disagree? Find a smallest tree on which they
disagree. Its leaves were settled at the outset. Both readings agree
on the smaller trees hanging from its root. The bottom arrow now forces
the same answer at the root. There is nowhere for a first disagreement
to occur.

This is the universal property of the **free algebra** of trees. Here
is the same claim written in one line.

$$
\operatorname{Hom}_{\mathrm{Alg}_\Sigma}(T(X),D)
\cong
\operatorname{Hom}_{\mathrm{Set}}(X,U(D)).
$$

Read it from right to left. Give the names in $X$ values in $D$.
The algebra $D$ already supplies the literals and the operations of
our signature $\Sigma$. Here $U(D)$ is the set of answers, forgetting
those operations. Your assignment extends uniquely to an
interpretation of every tree in $T(X)$. Going back is easy. Read only
the one-leaf trees bearing names.

<!-- proof -->

[The proof, naturality and recovering a tree](free-algebra.md)

<!-- /proof -->

## What may we forget?

The square compares two routes around **one tree**. Changing the tree
asks a new question. If we replace `x + (1 + 1)` by `(x + 1) + 1`,
must our two answers agree? Each tree has its own commuting square.
Nothing in the proof required addition to be associative.

Keep that question. We'll put it to our interpreter.
There we'll be able to [run the two squares side by side](03-interpreter.md#which-square-broke).

First there is a more immediate difficulty. In our little client we
read both children before we combined their answers. Suppose we did
the same for all three children of an `if`.

```text
if 1 then 7 else forever(0)
```

Suppose `forever` calls itself without stopping. If the last child
never returns, how will we ever get our seven?

[Next · Writing an interpreter](03-interpreter.md)
