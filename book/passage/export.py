"""Build a portable reading copy. The checked-in page also works directly."""

from base64 import b64encode
from pathlib import Path
import re


HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / "build/the-shape-of-a-sum.html"


def main():
    page = (HERE / "index.html").read_text()
    page = re.sub(r"<!-- book-only -->.*?<!-- /book-only -->", "", page, flags=re.S)
    page = page.replace('href="../../index.html"', 'href="#calls"')
    page = page.replace('<a href="../part-i.html">Part I</a>', 'Part I')
    page = page.replace('<html lang="en">', '<html lang="en" data-portable>')
    icon = b64encode((HERE / "mark.svg").read_bytes()).decode("ascii")
    page = page.replace('"mark.svg"', f'"data:image/svg+xml;base64,{icon}"')
    style = (HERE / "paper.css").read_text()
    page = page.replace('<link rel="stylesheet" href="paper.css">', f"<style>{style}</style>")
    # Inline scripts run immediately, so move them after the elements they use.
    sources = re.findall(r'<script defer src="(.*?\.js)"></script>', page)
    page = re.sub(r'<script defer src=".*?\.js"></script>\n', "", page)
    scripts = "\n".join(f"<script>\n{(HERE / s).read_text()}</script>" for s in sources)
    page = page.replace("</body>", scripts + "\n</body>")
    page = re.sub(r'<noscript>.*?</noscript>', '<noscript>Enable JavaScript for the figures.</noscript>', page)
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(page)
    print(OUT)


if __name__ == "__main__":
    main()
