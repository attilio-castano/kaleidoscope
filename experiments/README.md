# Experiments

Some of the questions in [Kaleidoscope](../README.md) are still open.
Here we can try several answers, follow unexpected results and keep track
of what we learn. You can follow the book without running any of these
experiments.

## Investigations

| Question | Status |
| --- | --- |
| [How much of an interpreter can Mojo eliminate?](specialization/README.md) | Completed |
| [What survives floating-point reassociation?](reassociation/README.md) | Under investigation |

## Start with a question

Give each investigation a directory named for its subject. Begin with a
`README.md` that explains the question, why it matters and what observation
might change our minds. A proposal can stay in that form until we're ready
to pursue it.

Keep related experiments, notes and small examples together. If a question
leads to several competing implementations, give them room to develop
independently. Add shared tools when we find ourselves repeating the same
work.

**Experiments may import the library. The library must remain usable
without the experiments.**

Keep experimental dependencies and checks separate from the reader's
setup. An investigation can try a nightly compiler or explore a failing
example while the book continues to work with its own
[toolchain](../README.md#toolchain).

## Make a result reproducible

When an investigation begins, update its status here and in its own
README. For each result, record enough for someone else to repeat the
experiment and judge the conclusion.

- Identify the source revision, exact tool versions and relevant machine
  details.
- Give the inputs, commands and expected observations. Include the baseline
  and compiler flags for comparisons.
- Explain what happened, what we think explains it and what remains
  uncertain. Keep counterexamples that narrow the claim.

Keep source and small, illuminating excerpts alongside the investigation.
Direct generated binaries, full IR dumps and large measurement files to a
disposable, ignored `build/` directory when setting up a runnable experiment.

When an idea earns a place in the library or the book, link to its new
home. [The Rhythm of Kaleidoscope](../docs/rhythm.md) describes how we
decide what to carry forward.
