"""Check that a client outside the source tree can import the library."""

from std.testing import TestSuite


def test_import() raises:
    # Resolving the import at compile time is the check.
    import kaleidoscope


def main() raises:
    TestSuite.discover_tests[__functions_in_module()]().run()
