"""One arithmetic program with several meanings."""


trait Arithmetic(Copyable, Deinitable):
    def __add__(self, rhs: Self) -> Self:
        ...

    def __mul__(self, rhs: Self) -> Self:
        ...


def polynomial[A: Arithmetic](x: A, one: A) -> A:
    return x * x + (one + one) * x + one


@fieldwise_init
struct Number(Arithmetic):
    var value: Float64

    def __add__(self, rhs: Self) -> Self:
        return Self(self.value + rhs.value)

    def __mul__(self, rhs: Self) -> Self:
        return Self(self.value * rhs.value)


@fieldwise_init
struct Dual[A: Arithmetic](Arithmetic):
    var value: Self.A
    var tangent: Self.A

    def __add__(self, rhs: Self) -> Self:
        return Self(self.value + rhs.value, self.tangent + rhs.tangent)

    def __mul__(self, rhs: Self) -> Self:
        return Self(
            self.value * rhs.value,
            self.tangent * rhs.value + self.value * rhs.tangent,
        )


def differentiate[A: Arithmetic](x: A, one: A, zero: A) -> Dual[A]:
    return polynomial(
        Dual[A](x.copy(), one.copy()), Dual[A](one.copy(), zero.copy())
    )


struct Expression(Arithmetic):
    """Fold only the small integer literals in this example."""

    var text: String
    var known: Optional[Int]

    def __init__(out self, var text: String):
        self.text = text^
        self.known = None

    def __init__(out self, n: Int):
        self.text = String(n)
        self.known = n

    def __add__(self, rhs: Self) -> Self:
        if self.known and rhs.known:
            return Self(self.known.value() + rhs.known.value())
        return Self("(" + self.text + "+" + rhs.text + ")")

    def __mul__(self, rhs: Self) -> Self:
        if self.known and rhs.known:
            return Self(self.known.value() * rhs.known.value())
        return Self("(" + self.text + "*" + rhs.text + ")")


comptime SYMBOLIC = differentiate(Expression("x"), Expression(1), Expression(0))
comptime VALUE = String("def f(x) ", SYMBOLIC.value.text, ";")
comptime SLOPE = String("def df(x) ", SYMBOLIC.tangent.text, ";")
