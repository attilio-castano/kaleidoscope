"""A static body and a dynamic stopping time."""

from std.sys import argv
from std.testing import assert_equal


@fieldwise_init
struct State(ImplicitlyCopyable):
    var a: UInt64
    var b: UInt64


@fieldwise_init
struct Rule(ImplicitlyCopyable):
    """The two rows of a matrix describe simultaneous assignments."""

    var a0: UInt64
    var a1: UInt64
    var b0: UInt64
    var b1: UInt64

    def step(self, s: State) -> State:
        return State(
            self.a0 * s.a + self.a1 * s.b,
            self.b0 * s.a + self.b1 * s.b,
        )


comptime FIB = Rule(0, 1, 1, 1)
comptime PELL = Rule(0, 1, 1, 2)


def run(rule: Rule, threshold: UInt32) -> UInt64:
    var s = State(0, 1)
    while s.b < UInt64(threshold):
        s = rule.step(s)
    return s.b


def specialize[rule: Rule](threshold: UInt32) -> UInt64:
    return run(materialize[rule](), threshold)


# Keep the same observation boundary around each client of run().
@inline(.never)
def runtime(rule: Rule, t: UInt32) -> UInt64:
    return run(rule, t)


@export
@inline(.never)
def literal_fib(t: UInt32) abi(.c) -> UInt64:
    return run(FIB, t)


@export
@inline(.never)
def staged_fib(t: UInt32) abi(.c) -> UInt64:
    return specialize[FIB](t)


@export
@inline(.never)
def staged_pell(t: UInt32) abi(.c) -> UInt64:
    return specialize[PELL](t)


@export
@inline(.never)
def handwritten_fib(t: UInt32) abi(.c) -> UInt64:
    var a = UInt64(0)
    var b = UInt64(1)
    while b < UInt64(t):
        var old_a = a
        a = b
        b = old_a + b
    return b


@export
@inline(.never)
def handwritten_pell(t: UInt32) abi(.c) -> UInt64:
    var a = UInt64(0)
    var b = UInt64(1)
    while b < UInt64(t):
        var old_a = a
        a = b
        b = old_a + 2 * b
    return b


@export
@inline(.never)
def wrong_fib(t: UInt32) abi(.c) -> UInt64:
    var s = State(0, 1)
    while s.b < UInt64(t):
        s.a = FIB.step(s).a
        # This reads the updated a.
        s.b = FIB.step(s).b
    return s.b


def main() raises:
    var args = argv()
    if len(args) < 2:
        raise Error("supply a list of UInt32 thresholds")
    assert_equal(staged_fib(100), UInt64(144))
    assert_equal(staged_pell(100), UInt64(169))
    assert_equal(wrong_fib(100), UInt64(128))
    print("threshold Fibonacci Pell in-place")
    for i in range(1, len(args)):
        var n = Int(args[i])
        if n < 0 or n > 0xFFFFFFFF:
            raise Error("threshold outside UInt32 range")
        var t = UInt32(n)
        var fib = staged_fib(t)
        var pell = staged_pell(t)
        assert_equal(fib, handwritten_fib(t))
        assert_equal(fib, runtime(FIB, t))
        assert_equal(fib, literal_fib(t))
        assert_equal(pell, handwritten_pell(t))
        assert_equal(pell, runtime(PELL, t))
        print(t, fib, pell, wrong_fib(t))
