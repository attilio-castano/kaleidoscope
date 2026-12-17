"""Inspect generated instructions without installing MLIR."""

from std.testing import TestSuite, assert_equal
from kaleidoscope.mlir import emit_mlir
from kaleidoscope.resolution import resolve
from kaleidoscope.syntax import parse


def _emit(source: StringSpan) raises -> String:
    return emit_mlir(resolve(parse(source)))


def test_advance() raises:
    assert_equal(
        _emit("def advance(x) x + (1 + 1);"),
        """module {
  func.func @advance(%x: f64) -> f64 {
    %0 = arith.constant 1.0 : f64
    %1 = arith.constant 1.0 : f64
    %2 = arith.addf %0, %1 : f64
    %3 = arith.addf %x, %2 : f64
    return %3 : f64
  }
}""",
    )


def test_bindings_and_calls() raises:
    assert_equal(
        _emit("def f(a b) diff(b,a); def diff(u v) u-v; f(1,2);"),
        """module {
  func.func @f(%a: f64, %b: f64) -> f64 {
    %0 = func.call @diff(%b, %a) : (f64, f64) -> f64
    return %0 : f64
  }
  func.func @diff(%u: f64, %v: f64) -> f64 {
    %0 = arith.subf %u, %v : f64
    return %0 : f64
  }
  func.func @k.result() -> f64 {
    %0 = arith.constant 1.0 : f64
    %1 = arith.constant 2.0 : f64
    %2 = func.call @f(%0, %1) : (f64, f64) -> f64
    return %2 : f64
  }
}""",
    )


def test_comparison() raises:
    assert_equal(
        _emit("def test(x) x*x < 0.1;"),
        """module {
  func.func @test(%x: f64) -> f64 {
    %0 = arith.mulf %x, %x : f64
    %1 = arith.constant 0x3fb999999999999a : f64
    %2 = arith.cmpf olt, %0, %1 : f64
    %3 = arith.uitofp %2 : i1 to f64
    return %3 : f64
  }
}""",
    )


def test_a_call_does_not_enter_the_body() raises:
    assert_equal(
        _emit("def forever(x) forever(x);"),
        """module {
  func.func @forever(%x: f64) -> f64 {
    %0 = func.call @forever(%x) : (f64) -> f64
    return %0 : f64
  }
}""",
    )


def test_conditional_requires_control_flow() raises:
    var p = resolve(parse("def f(x) if x then 1 else 2;"))
    try:
        _ = emit_mlir(p)
    except problem:
        assert_equal(
            String(problem), "cannot emit 'if' at #3 without control flow"
        )
        return
    raise Error("unexpected eager conditional")


def main() raises:
    TestSuite.discover_tests[__functions_in_module()]().run()
