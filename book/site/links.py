"""Check local links in a freshly unpacked book, without network requests."""

from html.parser import HTMLParser
from pathlib import Path
import re
import sys
from urllib.parse import unquote, urlsplit


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.targets = set()
        self.links = []
        source = path.read_text(encoding="utf-8")
        if path.suffix == ".md":
            # The book uses inline links and ATX headings. Ignore code examples.
            source = re.sub(r"^```.*?^```", "", source, flags=re.M | re.S)
            self.links.extend(re.findall(r"\]\(([^ )\n]+)\)", source))
            for title in re.findall(r"^#+ (.+)$", source, re.M):
                self.targets.add(re.sub(r"[^\w -]", "", title.lower()).replace(" ", "-"))
        self.feed(source)

    def handle_starttag(self, tag, attrs):
        for key, value in attrs:
            if key == "id":
                self.targets.add(value)
            if key in ("href", "src", "srcset") and value:
                self.links.append(value)


def main(root):
    # lexer.html is a fragment. Check its links in the assembled Chapter 1.
    pages = {
        p: Page(p) for p in root.rglob("*")
        if p.suffix in (".html", ".md") and p != root / "book/site/lexer.html"
    }
    if root / "index.html" not in pages:
        raise SystemExit("Missing index.html in the unpacked book")
    errors = []
    count = 0
    for path, page in pages.items():
        for href in page.links:
            link = urlsplit(href)
            if link.scheme or link.netloc:
                continue
            count += 1
            target = (path.parent / unquote(link.path)).resolve() if link.path else path
            if (link.path.startswith("/") or not target.is_relative_to(root) or not target.exists()
                    or (link.fragment and target in pages
                        and unquote(link.fragment) not in pages[target].targets)):
                errors.append(f"{path.relative_to(root)} → {href}")
    if errors:
        raise SystemExit("\n".join(errors))
    print(f"Checked {count} local references in {len(pages)} documents.")


if __name__ == "__main__":
    main(Path(sys.argv[1]).resolve())
