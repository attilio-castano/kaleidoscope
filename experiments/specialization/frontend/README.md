# One parser, two stages

What must we change in a parser to run it during compilation? Try
[the same function](parser.mojo) with a literal and a runtime string.

```mojo
comptime p = parse("def square(x) x * x;")
comptime if p.error != "":
    comptime assert False, String(p.error, " at byte ", p.offset)
else:
    comptime root = p.nodes[p.roots[0]]

var q = parse(source)
```

The scanner borrows the source through a `StringSpan`. The parser uses
ordinary Mojo loops, recursion, lists and exceptions. The public `parse`
function catches errors and returns a diagnostic with a zero-based byte
offset. Check `error` before indexing either list. Failed programs have
empty lists. Guard the first index operation with `comptime if`. An
assertion alone lets the elaborator attempt `roots[0]` on a failed
parse before reporting the diagnostic.

[Program](syntax.mojo) owns its nodes. Each body is a tree in postorder,
so each child has a smaller index than its parent. In `square`, nodes 0
and 1 read the argument and node 2 multiplies them. A call has one child,
its argument. It also refers to a function by declaration number. We
resolve those references after reading the last definition. A cycle in
the call graph is compatible with a finite tree for each body.

## Source fragment

- Write one or more definitions of the form `def name(arg) expression;`.
  The first function is the entry point. Every function takes one argument.
  A bare name refers to the current argument. A call resolves a function
  name, including forward and recursive references. The host supplies
  the input. The standalone call `fib(10);` in the book's opening example
  is outside this grammar.
- Identifiers use ASCII letters, underscores and digits, with no leading
  digit. The words `def`, `if`, `then` and `else` are reserved. A `#`
  starts a comment that runs to the next line feed or end of input.
- Decimal literals have at least one digit and at most one decimal
  point. Mojo converts them to `Float64`. Overflow to infinity is rejected.
  Rounding to a subnormal or zero is allowed. Write `0 - x` for subtraction
  from zero. Unary signs and exponent notation are outside this fragment.
- Binary operators associate to the left. From tightest to loosest, the
  groups are `* /`, `+ -` and `<`. Parentheses group expressions. An
  `if condition then yes else no` consumes the full expression after
  `else`. Use parentheses around the conditional to combine its result
  with another operation.
- The [evaluator](../engine.mojo) uses binary64 values throughout.
  `<` returns 1 or 0. A condition succeeds when its value differs from zero.
  Both signs of zero are false and a NaN is true. Evaluate the condition,
  then only the selected arm. A call evaluates its argument in the caller
  before binding the result in the callee.

This prototype assumes small trusted sources. Nesting consumes stack,
function lookup scans the declaration list, and the parser imposes no
resource bounds.

## Check both paths

Run from the repository root with the [locked toolchain](../../../docs/development.md).

```sh
uv run --locked --offline mojo run -I experiments/specialization experiments/specialization/frontend/test_parser.mojo
```

The [tests](test_parser.mojo) compare fields across both stages and check
the tree shape and resolved calls against independent expectations.
They include halfway decimals, the least positive binary64 subnormal,
overflow, malformed expressions and invalid names. They do not exercise
the evaluator.

## Check the last bit

A shared parser could make the same rounding mistake at both stages.
The optional [decimal check](decimal_check.py) uses Python integer
arithmetic to compute the expected binary64 bits. It generates pairs of
neighboring floats, writes the exact decimal halfway between them and
moves the last decimal digit one step in each direction. This probes which
way a tie rounds and whether a very late digit changes the result.

```sh
uv run --locked --offline python experiments/specialization/frontend/decimal_check.py
```

The generated Mojo client checks 30 hard cases at compile time. It then
reads those cases and a larger seeded corpus from a file at runtime.
Overflow must produce the parser's diagnostic. Every other input must
match the exact calculation and CPython's conversion bit for bit.

With the locked Mojo 1.3.0rc1 and CPython 3.13.5 on Apple silicon, all
30 compile-time checks and all 41,708 distinct runtime spellings passed.
These are sample checks for literal conversion. Arithmetic performed
after parsing needs its own tests.
