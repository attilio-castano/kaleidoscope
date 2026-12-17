# 1. Where does a word end?

[Contents](../README.md#part-i--building-a-language) · [Language reference](language.md) · [Mojo source](../src/kaleidoscope/syntax/lexer.mojo)

There are no spaces in `fib(x-1)`. How did you know to stop at the `b`?

<!-- lexer-figure -->

```text
    f i b ( x - 1 )
    0 1 2 3 4 5 6 7
```

<!-- /lexer-figure -->

To find the first three letters, we had to look at four. The `(` tells
us where `fib` ends. We leave it exactly where we found it, ready to
begin the next token.

Now look at the whole program. How many times do you see the name `fib`?

```text
def fib(x)
    if x < 3 then
        1
    else
        fib(x-1) + fib(x-2);

fib(10);
```

I count four. Change the last line to `fib(3);` and I still count four.
Yet I expect a computer to do considerably less work the second time.
We'll return to that puzzle in Chapter 3. For now I'd be delighted if we
could teach the computer to count to four.

## Our first client

Kaleidoscope is the language we're building. Mojo is the language we're
using to build it. You'll find the library in [src/kaleidoscope](../src/kaleidoscope)
and the little programs that use it in [examples](../examples).

With [uv and a C linker](../docs/development.md#which-tools-do-i-need)
installed, run these commands from the repository root. We'll start with
just the eight characters of `fib(x-1)` from the fifth line.

```sh
uv sync --locked
uv run --locked mojo run -I src examples/tokens.mojo
```

You should see

```text
[0, 3) name 'fib'
[3, 4) symbol '('
[4, 5) name 'x'
[5, 6) symbol '-'
[6, 7) number '1'
[7, 8) symbol ')'
[8, 8) end
```

We call each item a **token**, and the program that discovers them a
**lexer**. The first token says that the bytes starting at zero and stopping
just before three spell a name. The next token begins exactly where the
first left off. The length of a token is the difference of those positions.

There's a small gift for the parser at the end. If it wants one more
expression after the last character, we have a place to point.

## A single plus sign

Go back to the indented program. Let your eye travel one character
past the space after `fib(x-1)`. There it is. The only `+` in the
whole program.

<!-- plus -->

Our lexer gives it one byte, from 65 up to 66. It gives the `-`
inside each call the same kind of token, a symbol. It has no idea
how often we'll add or subtract.

Keep an eye on that `+`. We'll meet it again in each chapter.

## Inside the client

Open [tokens.mojo](../examples/tokens.mojo). Here is the heart of it.

```mojo
for token in tokenize(source):
    print(token)
```

Mojo finds `from kaleidoscope.syntax import tokenize` because we supplied
`-I src`. You can use this much of Kaleidoscope in a program of your own
without ever building the rest of the compiler.

## A word for a word

Try a prediction before you run this.

```sh
uv run --locked mojo run -I src examples/tokens.mojo 'if if2 _if if_then'
```

How many keywords do you expect?

We have four reserved words, `def`, `if`, `then` and `else`. A tempting
way to recognize `if` is to look for an `i` followed by an `f`. That would
make it rather awkward to name a function `iffy`.

Instead we read the longest possible name. We allow an ASCII letter or
underscore at the start and digits as well thereafter. Only then do we
ask whether the whole word is reserved.

Find this loop in [the lexer](../src/kaleidoscope/syntax/lexer.mojo).

```mojo
if _letter(c):
    i += 1
    while i < len(data) and (_letter(data[i]) or _digit(data[i])):
        i += 1
    kind = _word(source[byte=start:i])
```

In `fib(x-1)`, the loop stops with `i` equal to three. We have looked at
the opening parenthesis but left it for the next token. This is a useful
way to read the entire scanner. At the top of its outer loop, `i` always
points to the first byte we still have to deal with.

## Who owns the name?

If we take a book off a shelf and put a slip of paper between pages 4
and 5, what happens to the bookmark when we return the book?

Our client owns a `String`. While it has that string, the lexer can
borrow the spelling of `fib` directly from it. A `StringSpan` is a view
of such a stretch of text. Each token has its own starting position and
a view that knows how long the spelling is.

```mojo
@fieldwise_init
struct Token[origin: ImmOrigin](ImplicitlyCopyable, Writable):
    var kind: Kind
    var text: StringSpan[Self.origin]
    var start: Int
```

This is the data part of the definition. `@fieldwise_init` lets us
construct a token by supplying those three fields in order.
`ImplicitlyCopyable` lets us pass a token around cheaply. Copying the
view still leaves us looking at the same characters. The `Writable`
implementation just below these lines gives us the printout we saw earlier.

The most interesting word here is `origin`. The square brackets introduce
a compile-time parameter. `Self.origin` refers to that parameter inside
the definition. Follow it through the signature of `tokenize`.

```mojo
def tokenize[
    origin: ImmOrigin, //
](source: StringSpan[origin]) raises Diagnostic -> List[Token[origin]]:
```

Mojo infers the parameter before `//` from the argument. The input view
and every token in the result carry the same origin. Mojo can check that
we keep the source alive for as long as those tokens borrow it.

Imagine reading a line at an interactive prompt, defining `square` and
then discarding the line. We'd like to use `square` on the next line. By
the time we've finished reading the definition we'll need to own the name
or keep the text it came from. Keep that question in mind for Chapter 2.

## One spelling, several possible meanings

Look at `Kind` near the top of the lexer.

```mojo
union Kind(ImplicitlyCopyable):
    case identifier()
    case keyword()
    case number()
    case symbol()
    case end()
```

A union lets us say that a value is one of several alternatives. See how
`Token.write_to` uses `match` to choose what to print for each one.
A `-` is a symbol. Discovering which expressions it subtracts will be
someone else's job.

Try giving our lexer three ways to write the same number.

```sh
uv run --locked mojo run -I src examples/tokens.mojo '.5 0.5 00.50'
```

We keep each spelling. A later step will give them the same numerical
value. For now we only care whether the spellings make sense.

## A mistake worth keeping

```sh
uv run --locked mojo run -I src examples/tokens.mojo '1.2.3;'
```

```text
line 1, byte 3: second decimal point
1.2.3;
   ^
```

Why is the caret under the second point? The prefix `1.2` is fine.
We can identify the first byte where our attempt to read a decimal
went wrong. The lexer raises a [Diagnostic](../src/kaleidoscope/syntax/diagnostic.mojo)
with that offset and an explanation. The client supplies the source to
`render` when it wants to show the line.

Try `# π` as a comment. Our scanner skips to the next line feed or the
end of input. The source is UTF-8, and `π` occupies two bytes. Outside
comments our little language uses ASCII tokens. Counts in bytes let us
slice exactly the original text even after a long comment in Greek.

The [tests](../tests/test_lexer.mojo) give Mojo the same short program
during compilation and at runtime. They also make the same mistake twice.
Both times we want the same answer, down to the position of the caret.

```sh
uv run --locked mojo run -I src tests/test_lexer.mojo
```

## Four occurrences

Give the client our whole program on one line.

```sh
uv run --locked mojo run -I src examples/tokens.mojo 'def fib(x) if x < 3 then 1 else fib(x-1) + fib(x-2); fib(10);'
```

The four names begin at bytes 4, 32, 43 and 53. Try changing the first
one to `fibonacci`. What happens to the other three positions? Does the
lexer complain that we have never defined `fib`?

Here's a small exercise. Change the client to count tokens whose text
equals `"fib"`. Include `# fib` at the end of the program and try again.
What would you have counted if you had simply searched the text?

We have discovered the words. Have we understood the program?

```text
1 + 2 * 3
```

We can now print all five tokens. To decide whether the answer is seven
or nine we will have to discover something between them.

[Next · Parsing and abstract syntax trees](02-parser.md)
