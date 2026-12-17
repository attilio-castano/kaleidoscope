# Run from the repository root. The reading editions themselves need no build.
MOJO = uv run --locked mojo
BUILD = $(MOJO) build -I src
PYTHON = uv run --locked python

.PHONY: test check figures clients browser mlir book

test:
	@set -e; for file in tests/test_*.mojo; do \
		echo "$$file"; \
		$(MOJO) run --fp-mode contract=off -I src "$$file"; \
	done

check: test figures browser

# Always rebuild both sides of the comparison from the same checkout.
clients:
	mkdir -p build
	$(BUILD) --fp-mode contract=off examples/run.mojo -o build/kaleidoscope
	$(BUILD) examples/emit.mojo -o build/emit

figures: clients
	$(BUILD) examples/tokens.mojo -o build/book-tokens
	$(BUILD) examples/tree.mojo -o build/book-tree
	$(BUILD) examples/interpretations.mojo -o build/book-read
	$(PYTHON) book/site/record.py --check
	$(PYTHON) book/site/execution.py --check
	node book/site/check-scan.cjs
	node book/site/check-trees.cjs
	node book/site/check-execution.cjs
	node book/site/check-emission.cjs
	$(PYTHON) book/passage/check.py

browser:
	node book/site/render.cjs --check
	node book/site/browser.cjs
	node book/site/lexer-browser.cjs
	node book/site/parser-browser.cjs
	node book/site/interpreter-browser.cjs
	node book/site/plus-browser.cjs
	node book/site/compiler-browser.cjs
	node book/passage/browser.cjs

# Requires external MLIR tools.
mlir: clients
	$(PYTHON) book/site/check-mlir.py --check

# Use committed files only, even if this checkout contains local tools.
book:
	mkdir -p build
	git archive --format=zip --output=build/book.zip HEAD index.html book docs \
		examples experiments src tests README.md CONTRIBUTING.md Makefile pyproject.toml uv.lock .python-version
