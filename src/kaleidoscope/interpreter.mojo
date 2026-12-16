"""Evaluate a resolved program by following its numbered expressions."""

from .resolution import Resolved, lookup
from .syntax import Operator


def _apply(op: Operator, a: Float64, b: Float64) -> Float64:
    match op:
        case .less():
            return 1.0 if a < b else 0.0
        case .add():
            return a + b
        case .subtract():
            return a - b
        case .multiply():
            return a * b
        case .divide():
            return a / b


def _eval(p: Resolved, i: Int, env: List[Float64]) -> Float64:
    match p.program.nodes[i]:
        case .number(value):
            return value
        case .variable(_):
            return env[p.targets[i]]
        case .binary(op, left, right):
            var a = _eval(p, left, env)
            var b = _eval(p, right, env)
            return _apply(op, a, b)
        case .conditional(condition, yes, no):
            if _eval(p, condition, env) != 0:
                return _eval(p, yes, env)
            return _eval(p, no, env)
        case .call(_, arguments):
            var values = List[Float64]()
            for arg in arguments:
                values.append(_eval(p, arg, env))
            var body = p.program.functions[p.targets[i]].body
            return _eval(p, body, values)


def evaluate(p: Resolved) raises -> Float64:
    """Run the optional result expression in an empty environment."""
    guard case .some(root) = p.program.result else:
        raise Error("no result expression, use call() to run a function")
    return _eval(p, root, List[Float64]())


def call(
    p: Resolved, name: StringSpan, values: List[Float64]
) raises -> Float64:
    """Call a function with values supplied by the host."""
    guard case .some(id) = lookup(p.program, name) else:
        raise Error("undefined function '", name, "'")
    ref f = p.program.functions[id]
    if len(values) != len(f.parameters):
        raise Error(
            "expected ", len(f.parameters), " arguments for '", name, "'"
        )
    return _eval(p, f.body, values)
