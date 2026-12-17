"""Resolve names once, before entering the interpreter."""

from .syntax import Diagnostic, Name, Program


@fieldwise_init
struct Resolved(Copyable):
    """Keep the syntax for inspection. Treat both tables as read-only.

    targets[i] is the parameter slot for a variable, the function number
    for a call, and unused (-1) on expressions that have no name.
    """

    var program: Program
    var targets: List[Int]


def lookup(program: Program, name: StringSpan) -> Optional[Int]:
    """Find a function by name, including one defined later in the program."""
    for i in range(len(program.functions)):
        if program.functions[i].name.text == name:
            return i
    return None


def arity_error(name: StringSpan, expected: Int, actual: Int) -> String:
    """Explain a wrong argument count to a caller in either language."""
    return String(
        "expected ",
        expected,
        " argument for '" if expected == 1 else " arguments for '",
        name,
        "', got ",
        actual,
    )


def _parameter(parameters: List[Name], name: Name) raises Diagnostic -> Int:
    for i in range(len(parameters)):
        if parameters[i].text == name.text:
            return i
    raise Diagnostic(name.start, String("unknown variable '", name, "'"))


def _check_child(first: Int, parent: Int, child: Int) raises Diagnostic:
    # Only a client building trees by hand can violate this invariant.
    if child < first or child >= parent:
        raise Diagnostic(
            0, String("invalid child #", child, " at expression #", parent)
        )


def _body(
    program: Program,
    parameters: List[Name],
    root: Int,
    mut targets: List[Int],
) raises Diagnostic:
    var first = len(targets)
    if root < first or root >= len(program.nodes):
        raise Diagnostic(0, String("invalid body root #", root))
    for i in range(first, root + 1):
        var target = -1
        match program.nodes[i]:
            case .number(_):
                pass
            case .variable(name):
                target = _parameter(parameters, name)
            case .binary(_, left, right):
                _check_child(first, i, left)
                _check_child(first, i, right)
            case .conditional(condition, yes, no):
                _check_child(first, i, condition)
                _check_child(first, i, yes)
                _check_child(first, i, no)
            case .call(name, arguments):
                guard case .some(id) = lookup(program, name.text) else:
                    raise Diagnostic(
                        name.start, String("undefined function '", name, "'")
                    )
                var count = len(program.functions[id].parameters)
                if len(arguments) != count:
                    raise Diagnostic(
                        name.start,
                        arity_error(name.text, count, len(arguments)),
                    )
                for child in arguments:
                    _check_child(first, i, child)
                target = id
        targets.append(target)


def resolve(var program: Program) raises Diagnostic -> Resolved:
    """Consume the syntax and bind every occurrence, even in unselected arms."""
    for i in range(len(program.functions)):
        ref f = program.functions[i]
        for j in range(i):
            if f.name.text == program.functions[j].name.text:
                raise Diagnostic(
                    f.name.start, String("duplicate function '", f.name, "'")
                )
        for p in range(len(f.parameters)):
            ref name = f.parameters[p]
            for q in range(p):
                if name.text == f.parameters[q].text:
                    raise Diagnostic(
                        name.start, String("duplicate parameter '", name, "'")
                    )

    var targets = List[Int]()
    for f in program.functions:
        _body(program, f.parameters, f.body, targets)
    if case .some(root) = program.result:
        _body(program, List[Name](), root, targets)
    if not targets or len(targets) != len(program.nodes):
        raise Diagnostic(0, "expected a body for every expression")
    return Resolved(program^, targets^)
