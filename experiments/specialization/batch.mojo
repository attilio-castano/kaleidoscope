"""Time separately compiled scalar kernels through the same call site."""

from std.benchmark import keep
from std.time import perf_counter_ns

comptime Kernel = def(Float64) thin abi(.c) -> Float64


@export
def time_batch(f: Kernel, x: Float64, count: Int) abi(.c) -> Int:
    var start = perf_counter_ns()
    for _ in range(count):
        var result = f(x)
        keep(result)
    return perf_counter_ns() - start
