# The language of Part I

How much language do we need to write this program?

```text
def fib(x)
    if x < 3 then
        1
    else
        fib(x-1) + fib(x-2);

fib(10);
```

We need names, numbers, arithmetic, comparisons, a choice between two
expressions and the ability to call a function, including the one we are
defining. Here's the contract for the first three chapters.

## Words and symbols

Source is UTF-8. A `#` starts a comment up to the next line feed or the
end of the text. Outside comments we recognize ASCII tokens. Spaces, tabs,
carriage returns and line feeds separate tokens. Offsets count bytes from
zero. A span includes its start and excludes its end.

- A name starts with a letter or underscore and continues with letters,
  underscores or digits. Case matters. Only the complete words `def`, `if`,
  `then` and `else` are reserved.
- A decimal has at least one digit and at most one point. `12`, `12.`,
  `12.5` and `.5` are valid. A second point in the same run is an error.
  Signs are separate operators. For a negative value write `0 - x`.
  Exponent notation and unary operators are outside Part I.
- The single-character symbols are `+ - * / < ( ) , ;`.
- Take the longest word or decimal at the current position. Thus `if2`
  is one identifier and `2x` is a number followed by a name. Adjacency
  never implies multiplication.

## Programs

A program has zero or more definitions followed by at most one result
expression. At least one of the two must be present. Each definition and
the optional result ends with a semicolon.

```text
def average(x y) (x + y) * .5;
average(3, 7);
```

List parameter names side by side in a definition. Separate arguments with
commas in a call, since each argument may itself be an expression. Empty
lists are allowed, so a constant function can be written `def two() 2;`.

```text
program    ::= definition* (expression ";")?          # nonempty
definition ::= "def" name "(" name* ")" expression ";"
expression ::= comparison
comparison ::= sum ( "<" sum )*
sum        ::= product ( ("+" | "-") product )*
product    ::= primary ( ("*" | "/") primary )*
primary    ::= decimal | name | "(" expression ")"
             | name "(" (expression ("," expression)*)? ")"
             | "if" expression "then" expression "else" expression
```

Read each repetition from the left. Multiplication and division bind
more tightly than addition and subtraction, which bind more tightly
than comparison. Each part of an `if` consumes the full expression up to
its delimiter. In `if x then y else z + 1` the addition belongs to the
last arm. To add one to the choice, write `(if x then y else z) + 1`.

## Names

All definitions in the program are visible to every call. This permits
recursion, mutual recursion and forward references. A bare name belongs
to the parameters of the enclosing definition. A name followed by `(`
selects a function. These uses are independent. A result expression has
no parameters.

Reject repeated definitions, repeated parameters in a single definition,
unbound names and calls with the wrong argument count. Check the whole
program before evaluating anything, including both arms of a conditional.

## Meaning

Numbers are binary64. Convert a literal once, rounding to nearest with ties
to even. Reject overflow of a literal to infinity. A literal may round to
a subnormal or to zero. Round each arithmetic operation separately, in
tree order, with the same rule. Arithmetic may produce infinities or NaNs.
In particular `0 / 0` produces NaN. Preserve signed zeros. We do not
observe NaN payloads or floating-point exception flags.

You can inspect the boundary between zero and the least positive number
in the [parser tests](../tests/test_parser.mojo). For a case where a single
rounding decision changes a branch, compare the [interpreter test](../tests/test_interpreter.mojo)
`test_separate_rounding` with the [calculation](../experiments/specialization/straight/README.md#a-difference-that-changes-the-answer).

Evaluate both operands from left to right. Ordered `<` returns `1` or `0`
and is false for unordered operands. A condition succeeds if its value
differs from zero. Both signed zeros are false and NaN is true. Evaluate
the condition first and only the selected arm.

Evaluate arguments from left to right in the caller. Bind the resulting
values to the callee's parameters in a fresh environment and evaluate its
body. Calls may diverge. The examples assume small programs that fit on
the host stack.

A result expression gives the value of the program. Definitions alone
leave a collection of functions a host can call. There is no implicit
call to the first function.
