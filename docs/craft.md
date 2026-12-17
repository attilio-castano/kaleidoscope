# The Craft of Kaleidoscope

## On writing beautiful software and explaining how it works

Kaleidoscope is a Mojo library and an accompanying book about the
construction, transformation and meaning of computer programs.

We aspire to write software that is a pleasure to read, a pleasure to use
and a pleasure to understand.

A good implementation can illuminate an idea. A good explanation can reveal
a simpler implementation. We intend to cultivate both abilities together.

[Our vision](vision.md) explains why we are building Kaleidoscope. This
document describes the qualities we value in the library, the book and the
relationship between them.

You can run the [two little clients](#3-write-a-library) with the Part I
library. The examples of later compiler stages are design sketches.

## 1. Begin with a little program

Before introducing a new abstraction, find a little program that gives us
a reason to want it.

Consider the expression

```text
1 + 2 * 3
```

Our lexer has done its job.

```text
Number(1) Plus Number(2) Star Number(3)
```

Why do we still have work to do?

There are at least two ways to understand the structure of this expression.

```text
      +                 *
     / \               / \
    1   *             +   3
       / \           / \
      2   3         1   2
```

One gives us 7. The other gives us 9.

We now have a reason to introduce syntax trees, grammatical structure and
operator precedence.

A small example can do a remarkable amount of intellectual work.

Choose examples carefully. Return to them as our understanding develops.
Give the reader time to become familiar with them.

## 2. Let the definitions guide the implementation

A beautiful implementation often begins with a good definition.

An arithmetic expression might be a number, a variable or the application
of a binary operator to two expressions.

$$
e ::= n \mid x \mid e_1 \mathbin{\circ} e_2
$$

This definition suggests a representation. It also suggests a family of
operations.

We can print an expression, evaluate it, count its nodes, collect its
variables or transform its subexpressions.

Consider evaluation. Let $\rho$ assign values to variables. For numbers,
variables and addition, we have

$$
\begin{aligned}
[\![n]\!]_\rho &= n \\
[\![x]\!]_\rho &= \rho(x) \\
[\![e_1 + e_2]\!]_\rho &= [\![e_1]\!]_\rho + [\![e_2]\!]_\rho.
\end{aligned}
$$

A reader who understands this definition should recognize it in our
interpreter. A programmer reading our interpreter should be able to
reconstruct the definition.

Look for representations that make this correspondence apparent.

## 3. Write a library

A reader interested in lexical analysis should be able to use the lexer
without constructing a compiler.

A reader interested in optimization should be able to construct an
expression without parsing a source file.

A reader interested in code generation should be able to examine the
result without executing it.

Try these two Mojo programs. The first has everything it needs to show
us the tokens. The second runs the same arithmetic.

```mojo
from kaleidoscope.syntax import tokenize

def main() raises:
    for token in tokenize("1 + 2 * 3"):
        print(token)
```

```mojo
from kaleidoscope.syntax import parse
from kaleidoscope.resolution import resolve
from kaleidoscope.interpreter import evaluate

def main() raises:
    var program = parse("1 + 2 * 3;")
    print(evaluate(resolve(program^)))
```

The [development guide](development.md#run-the-tests-and-format-the-source)
shows how to run the [lexer](../examples/tokens.mojo) and
[interpreter](../examples/run.mojo) on an expression of your choice.

The command-line compiler, the interpreter's interactive prompt, the
examples in the book and our experimental tools should all be clients
of the library.

Keep the knowledge of how to perform a computation close to the objects
involved in that computation.

Keep the knowledge of how to invoke it from a terminal at the boundary
of the application.

### Keep compiler interfaces small

Begin with the simplest interface that lets us inspect the computation
we are studying. When we first generate MLIR, write it as text. A reader
can change one operation, run the same tools again and see what happens
to the generated instructions.

Introduce a native interface when we can explain what it lets us do.
For example, we may want to compile a new function and call it from a
running interpreter. Keep the details of that interface separate from
the definitions of our language.

## 4. Make everything interesting inspectable

A student writes a function.

```text
def square(x)
    x * x;
```

What would they like to see?

Perhaps the tokens.

Perhaps the syntax tree.

```text
#0 = x
#1 = x
#2 = #0 * #1
def square(x) = #2
```

Perhaps the intermediate representation, the optimized program or the
assembly produced for their machine.

We should make it easy to ask.

```mojo
var program = parse(source)
var module = lower(program)
var optimized = optimize(module)

print(program)
print(module)
print(optimized)
```

Invest in printers, diagnostics, visualizations and small inspection tools.

A good representation tells a story about the computation it describes.
Give the reader the means to see that story.

### Let the reader run a diagram

Give a vertex a concrete value and an arrow an operation the reader can
inspect. Say what the diagram claims. A line joining two trees might
offer a rewrite to try. It takes a separate argument to show that the
rewrite preserves meaning.

Keep the drawing and the program in agreement. If a picture uses recorded
results, supply the inputs, arithmetic assumptions and a way to regenerate
them. Test a case in which the answers agree and one in which they differ.
Make both outcomes legible without depending on color alone.

## 5. Write beautiful Mojo

We want readers to learn Mojo by reading Kaleidoscope.

Use the language thoughtfully. Choose names that reveal the responsibilities
of an object. Make ownership understandable. Use value semantics where they
express the problem naturally. Introduce generic programming when it
illuminates a relationship between computations.

Consider the lifetime of a syntax tree.

Who owns its expressions? Can two expressions share a subtree? What happens
when we transform one of them? Can the original program still be inspected?

These are interesting questions about compiler design and interesting
questions about Mojo.

Explain the choices that matter.

When a library feature or a language construct allows us to remove
machinery and express an idea more directly, investigate it.

Our understanding of idiomatic Mojo will evolve. We should be willing to
rewrite earlier constructions when we discover something substantially
better.

### Write functions that can run at different stages

A parser needs characters. Does it need to know whether they came from a
file opened a moment ago or a string literal available during compilation?

Keep reading a file separate from parsing its contents. Make clear who
owns the text, how long a token can borrow it and what the resulting
program needs to keep.

When both stages are useful, try the same ordinary Mojo function at
compile time and at runtime. [Test both](../experiments/specialization/frontend/README.md)
with a valid program and with a mistake. Do we find the same expression?
Do we point to the same offending character?

### Stay close to the frontier

Before designing a substantial abstraction, find out what the latest
Mojo toolchain already makes possible. Read the current documentation,
study the implementation of the Mojo standard library and look for related
examples in Modular's compiler work. Do the same for MLIR and LLVM when
working on a pass or a lowering.

Try a promising technique on a little program. Can we express the idea
more directly? What changes in the generated code? What would a reader
need to understand to use it?

When a new feature gives us a clearer way to express an idea, teach it.
When an experimental capability opens an interesting question, investigate
it and record the exact build that made the experiment possible.

Keep the book's examples reproducible with the
[project toolchain](../README.md#toolchain).

## 6. Earn generality

Our first interpreter may contain a perfectly ordinary recursive function.

Later, we might discover that pretty printing, evaluation, optimization and
code generation share a common structure.

Perhaps there is a beautiful abstraction waiting for us.

Explore it.

Can we express several interpretations of the same computation through a
common traversal? Does this clarify the mathematical relationship between
them? Can we still understand each interpretation independently? What
happens to control flow, short-circuiting and effects?

A general abstraction should help us see something that was difficult to
see before.

We are happy to write two straightforward implementations while we discover
what they have in common.

## 7. Preserve the opportunity to learn

Imagine that we discover a particularly clever way to implement a parser
in fifty lines of Mojo.

It is elegant, efficient and nearly impossible to understand without
substantial prior knowledge of parsing.

What should we do?

We might discover a simpler formulation. We might introduce the clever
construction later in the book. We might keep both implementations and use
their differences to teach an important idea.

Educational software presents an interesting engineering constraint.

The reader encounters our implementation with considerably less knowledge
than we possessed when we wrote it.

Take that asymmetry seriously.

We want a student to experience the satisfaction of understanding a
sophisticated idea through a sequence of understandable steps.

## 8. Teach through experiments

Give the reader opportunities to make predictions.

```text
def forever(x)
    forever(x);

if 1 < 2 then
    7
else
    forever(0);
```

What should happen when we evaluate this program?

What would happen if we evaluated all three parts of the conditional
before selecting a result?

A small experiment introduces a fundamental distinction between a
conditional expression and a function call that evaluates all its arguments
before entering the function.

Encourage the reader to change programs, inspect intermediate results,
break implementations and discover why particular design decisions matter.

An exercise should occasionally surprise the person who wrote it.

## 9. Give errors as much care as successful computations

A reader writes a function and leaves out an operand.

```text
def square(x)
    x * ;
```

We could report

```text
Parse error.
```

We could also report

```text
line 2, byte 22: expected an expression after '*'
    x * ;
        ^
```

The second message teaches something about the language.

Preserve source locations when they help us explain a computation.
Distinguish errors in a user's program from limitations of our
implementation. Make failed transformations and unsuccessful experiments
understandable.

A compiler spends a considerable part of its life in conversation with
a programmer.

We should make it a good conversationalist.

## 10. Make transformations first-class

A compiler spends much of its time turning one program into another.

Consider constant folding.

```text
x + (2 * 3)
```

becomes

```text
x + 6
```

We would like to express this transformation directly.

```mojo
var original = parse_expression("x + (2 * 3)")
var folded = fold_constants(original)

print(original)
print(folded)
```

A transformation should have an understandable domain, a stated purpose
and a description of the properties it preserves.

Where practical, make transformations independently executable and
composable.

A reader should be able to write a new optimization pass, apply it to a
little program and investigate its behavior without learning the entire
architecture of the compiler.

## 11. Ask what makes a transformation correct

Consider a familiar algebraic identity.

$$
x \times 0 = 0.
$$

Should our compiler replace every expression of the form `x * 0` with `0`?

What if `x` evaluates to infinity? What if it evaluates to NaN? What if
evaluating `x` has an observable effect? What if it never terminates?

The identity is an invitation to investigate the semantics of our language.

When we implement an optimization, ask these questions.

- What mathematical property justifies it?
- Under which assumptions does that property hold?
- Which observations must the transformation preserve?
- Can we construct a counterexample when an assumption is removed?
- How might we establish the claim more generally?

Let these questions become a familiar part of compiler construction.

### Give arithmetic a precise meaning

Consider the expression `x * x + 2 * x + 1`. How many times do we round?
May the compiler combine a multiplication and an addition and round
their result just once?

Now use the expression as the condition of an `if`. In our
[rounding experiment](../experiments/specialization/straight/README.md#how-many-inputs-change-the-branch),
one version computed zero where another computed a small positive number.
The two versions chose different arms.

Begin with the interpreter. Say which values an operation accepts, when
it rounds and what a program can observe about the result. When we give
the compiler more freedom, keep an example that shows what can change.

## 12. Separate correctness from performance

An optimization makes two interesting promises.

It preserves something we care about.

It improves something we care about.

These promises require different kinds of evidence.

A mathematical argument might establish that a transformation preserves
the result of a computation. Inspecting the generated code might reveal
that the transformation eliminates a memory allocation. A benchmark might
tell us whether that elimination matters on a particular machine.

Be precise about what we have established.

When comparing implementations, preserve the programs, inputs, compiler
settings and measurements that make the comparison meaningful.

An unsuccessful optimization can teach us a great deal about a compiler.

## 13. Keep the book close to the code

The reader should be able to move from an explanation to its implementation
and back again.

Use real definitions from the library whenever possible. Link to the
relevant source. Keep executable examples small enough to understand
and complete enough to run.

Compile and test the examples we ask readers to execute.

When a simplified construction helps develop an idea, explain what has
been omitted and where the complete construction can be found.

When the library changes, consider what the change means for the book.

A chapter is complete when a reader can follow its argument, run its
experiments and find the software that makes them possible.

## 14. Write with affection for the reader

Remember what it felt like to encounter these ideas for the first time.

Introduce a question before introducing the machinery required to answer it.

Give definitions room to breathe. Use diagrams when structure is easier to
see than to describe. Use mathematics when it makes an argument clearer.
Use code when it makes an idea tangible.

Avoid describing an important step as trivial, obvious or left as an
exercise simply because we have become familiar with it.

Trust the reader's intelligence. Respect their time.

Occasionally, pause to appreciate the beauty of what we have discovered.

## 15. Leave room for discovery

There are questions in Kaleidoscope whose answers we do not yet know.

We want to investigate them honestly.

Distinguish established results, working implementations, experimental
observations and conjectures. Preserve interesting counterexamples.
Explain the limitations of an experiment. Follow unexpected results when
they suggest something worth understanding.

A research investigation may require considerably more machinery than
belongs in an introductory chapter.

Give it a place of its own.

When an investigation yields a particularly illuminating idea, bring that
idea back into the library and the book.

## The standard

Imagine a reader who has just finished our chapter on interpreters.

They close the book, open the source code and begin to wonder whether
they could teach the language something new.

An hour later, they have added a small feature, written a test and
discovered a question about evaluation that they had never considered
before.

The library has given them the means to investigate it. The book has
given them the confidence to try.

This is the experience we are designing Kaleidoscope to support.

**Write software that rewards curiosity. Write explanations that invite
experimentation. Leave the reader capable of discovering something we
have yet to understand.**
