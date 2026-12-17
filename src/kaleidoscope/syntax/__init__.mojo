"""Read Kaleidoscope source."""

from .diagnostic import Diagnostic
from .lexer import Kind, Token, tokenize
from .tree import Expr, Function, Name, Operator, Program
from .parser import parse
