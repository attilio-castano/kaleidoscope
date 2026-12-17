"""Emit textual MLIR for resolved Kaleidoscope programs without conditionals."""

from std.memory import bitcast
from .resolution import Resolved
from .syntax import Name, Operator


def _literal(value: Float64) -> String:
    # Keep small whole numbers legible. For everything else MLIR accepts
    # the actual f64 bit pattern, even for negative zero and subnormals.
    var bits = bitcast[DType.uint64](value)
    if bits < bitcast[DType.uint64](Float64(1000000)) and value == Float64(
        Int(value)
    ):
        return String(Int(value), ".0")
    return hex(bits)


struct _Body:
    var text: String
    var next: Int

    def __init__(out self):
        self.text = String()
        self.next = 0

    def emit(mut self, operation: String) -> String:
        var result = String("%", self.next)
        self.next += 1
        self.text.write("    ", result, " = ", operation, "\n")
        return result^

    def binary(mut self, op: Operator, a: String, b: String) -> String:
        var instruction: String
        match op:
            case .less():
                var bit = self.emit(
                    String("arith.cmpf olt, ", a, ", ", b, " : f64")
                )
                return self.emit(String("arith.uitofp ", bit, " : i1 to f64"))
            case .add():
                instruction = "arith.addf"
            case .subtract():
                instruction = "arith.subf"
            case .multiply():
                instruction = "arith.mulf"
            case .divide():
                instruction = "arith.divf"
        return self.emit(String(instruction, " ", a, ", ", b, " : f64"))

    def visit(
        mut self, p: Resolved, i: Int, parameters: List[Name]
    ) raises -> String:
        match p.program.nodes[i]:
            case .number(value):
                return self.emit(
                    String("arith.constant ", _literal(value), " : f64")
                )
            case .variable(_):
                return String("%", parameters[p.targets[i]])
            case .binary(op, left, right):
                var a = self.visit(p, left, parameters)
                var b = self.visit(p, right, parameters)
                return self.binary(op, a, b)
            case .call(_, arguments):
                ref callee = p.program.functions[p.targets[i]]
                var args = String()
                var types = String()
                for j in range(len(arguments)):
                    if j:
                        args.write(", ")
                        types.write(", ")
                    args.write(self.visit(p, arguments[j], parameters))
                    types.write("f64")
                return self.emit(
                    String(
                        "func.call @",
                        callee.name,
                        "(",
                        args,
                        ") : (",
                        types,
                        ") -> f64",
                    )
                )
            case .conditional(_, _, _):
                raise Error("cannot emit 'if' at #", i, " without control flow")


def _function(
    p: Resolved, name: String, parameters: List[Name], root: Int
) raises -> String:
    var body = _Body()
    body.text.write("  func.func @", name, "(")
    for j in range(len(parameters)):
        if j:
            body.text.write(", ")
        body.text.write("%", parameters[j], ": f64")
    body.text.write(") -> f64 {\n")
    var result = body.visit(p, root, parameters)
    body.text.write("    return ", result, " : f64\n  }\n")
    return body.text.copy()


def emit_mlir(p: Resolved) raises -> String:
    """Translate a resolved source program. Names use the lexer’s ASCII grammar.

    A dot cannot occur in a source name, so @k.result is always available
    for an optional top-level expression. No input values are required.
    """
    var text = String("module {\n")
    for f in p.program.functions:
        text.write(_function(p, f.name.text, f.parameters, f.body))
    if case .some(root) = p.program.result:
        text.write(_function(p, "k.result", List[Name](), root))
    text.write("}")
    return text^
