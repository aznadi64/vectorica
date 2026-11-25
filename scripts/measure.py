import json
import shutil
import subprocess
import tarfile
import tempfile
import webbrowser
from http.server import HTTPServer, SimpleHTTPRequestHandler
from pathlib import Path

KATEX_VERSION = "0.19.1"

PAGE = Path(__file__).parent / "measure.html"
OUTPUT = Path(__file__).parent.parent / "src" / "math" / "measurements.ts"


def download_katex(dst):
    command = ["npm", "pack", f"katex@{KATEX_VERSION}", "--pack-destination", dst]
    subprocess.run(command, check=True, stdout=subprocess.DEVNULL)

    with tarfile.open(dst / f"katex-{KATEX_VERSION}.tgz") as archive:
        archive.extractall(dst, filter="data")

    return dst / "package"


def measure_in_browser(directory):
    posted = {}

    class Handler(SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=directory, **kwargs)

        def do_POST(self):
            length = int(self.headers["Content-Length"])
            body = self.rfile.read(length)
            posted.update(json.loads(body))
            self.send_response(204)
            self.end_headers()

        def log_message(self, format, *args):
            pass

    port = 8766

    with HTTPServer(("127.0.0.1", port), Handler) as server:
        url = f"http://127.0.0.1:{port}/"
        print(f"Measuring KaTeX at {url} in your browser.")
        webbrowser.open(url)

        while not posted:
            server.handle_request()

    if "error" in posted:
        raise SystemExit(f"KaTeX failed: {posted['error']}")

    return posted["results"]


def number(value):
    fixed = f"{value:.4f}"
    text = fixed.rstrip("0").rstrip(".")
    return "0" if text == "-0" else text


def string(value):
    escaped = value.replace("\\", "\\\\").replace("'", "\\'")
    return f"'{escaped}'"


def array(items):
    items_text = ", ".join(items)
    return f"[{items_text}]"


def entry(input, measurement):
    width = number(measurement["width"])
    height = number(measurement["height"])
    depth = number(measurement["depth"])

    glyphs = []

    for char, x, y, size in measurement["glyphs"]:
        glyph = [string(char), number(x), number(y), number(size)]
        glyphs.append(array(glyph))

    fields = [
        f"width: {width}",
        f"height: {height}",
        f"depth: {depth}",
        f"glyphs: {array(glyphs)}",
    ]

    if measurement["rules"]:
        rules = []

        for rule in measurement["rules"]:
            rule_values = [number(value) for value in rule]
            rules.append(array(rule_values))

        fields.append(f"rules: {array(rules)}")

    if measurement["roots"]:
        roots = []

        for root in measurement["roots"]:
            root_values = [number(value) for value in root]
            roots.append(array(root_values))

        fields.append(f"roots: {array(roots)}")

    fields_text = ", ".join(fields)
    return f"  {string(input)}: {{ {fields_text} }},"


INPUTS = [
    # Scripts
    "x",
    "x^2",
    "f^2",
    "f_1",
    "x_k^2",
    "x_b^y",
    r"x_{\frac{a}{b}}",
    "{(x)}^2",
    "{(x)}_1",
    "{(x)}_1^2",
    r"\frac{a}{b}^2",
    "f'",
    "f''",
    "f'^2",
    "f'_1",
    "e^{-x^2}",
    "x^{y_1}",
    "x_{y^2}",
    "x^{a+b}",
    "x^{a=b}",
    r"x^{\sin a}",
    "x^{y^z}",
    "x_{a_b}",
    "x^{y^{a+b}}",
    # Fractions
    r"\frac{a}{b}",
    r"\frac{abc}{d}",
    r"\frac{x^2}{y_1}",
    r"\frac{y}{x}",
    r"x^{\frac{a}{b}}",
    r"\frac{\frac{a}{b}}{c}",
    r"\frac{a}{\frac{b}{c}}",
    r"\frac{a+b}{c}",
    r"\frac{1}{2}x",
    r"x^{\frac{1}{2}}_1",
    r"\frac{a}{b}\frac{c}{d}",
    r"\frac{a}{x^2}",
    r"x^a_{\frac{b}{c}}",
    r"\frac{\frac{\frac{a}{b}}{c}}{d}",
    r"x^{y^{\frac{a}{b}}}",
    r"\frac{a}{b}_1",
    r"\frac{1}{x^{y^2}}",
    # Spacing between atoms
    "a+b",
    "-a",
    "a=-b",
    "a=+b",
    "a+",
    "(-a)",
    ",=",
    "a,b",
    "a;b",
    "a:b",
    "(a)+b",
    r"\frac{a}{b}+c",
    r"a\frac{b}{c}",
    r"\frac{a}{b}=c",
    "a<b",
    r"a\le b",
    r"a\to b",
    r"a\cdot b",
    r"a\times b",
    r"a\pm b",
    # Function names
    r"\sin x",
    r"\log x",
    r"\sin(x)",
    r"\sin^2 x",
    r"x\sin x",
    r"\exp x+1",
    # Text
    r"\text{if } x",
    r"\text{fg}",
    r"\text{a b}",
    r"\text{x}^2",
    r"\text{f}x",
    r"\mathrm{f}x",
    r"\mathrm{f}_1",
    r"\mathrm{a+b}",
    r"\mathrm{a b}",
    r"\mathrm{d}x",
    # Spaces
    r"a\,b",
    r"a\:b",
    r"a\;b",
    r"a\!b",
    r"a\ b",
    r"a\quad b",
    r"a\qquad b",
    r"x^{a\,b}",
    r"x^{a\quad b}",
    r"x^{a\ b}",
    # Symbols
    "2x",
    r"\alpha\beta",
    r"\Gamma\Delta",
    r"\partial f",
    r"\partial_x f",
    r"\infty",
    r"\nabla f",
    r"x\in A",
    r"a\ldots b",
    r"a\dots b",
    r"\vartheta\varphi\epsilon",
    "[a]",
    r"\{a\}",
    "a/b",
    "a!",
    "a'",
    # Big operators
    r"\sum",
    r"\int",
    r"\prod",
    r"\sum_{n=1}^{\infty}",
    r"\sum_n",
    r"\sum^{n^2}",
    r"\sum^y",
    r"\prod_{i=1}^n x_i",
    r"\int_0^1",
    r"\int_a^b f(x)\,dx",
    r"\int x",
    r"a+\sum b",
    r"\frac{\sum_n x}{2}",
    r"\frac{\int_0^1 x}{2}",
    r"x^{\sum}",
    r"\lim x",
    r"\lim_{x\to 0} f(x)",
    r"\max_n x",
    r"\frac{\lim_{x} a}{b}",
    # Square roots
    r"\sqrt{x}",
    r"\sqrt{y}",
    r"\sqrt{x^2}",
    r"x^{\sqrt{y}}",
    r"\sqrt{x}\sqrt{y}",
    r"\sqrt{x^{y^2}}",
    r"\sqrt{}",
    r"\sqrt{x}+1",
    r"\frac{\sqrt{x}}{2}",
    r"\sqrt{x^{y^{z^2}}}",
    r"\frac{\sqrt{\frac{a}{b}}}{c}",
    r"\sqrt{\frac{a}{b}}",
    r"\sqrt{\sum_{n=1}^{\infty}}",
    r"\sqrt{\frac{\frac{a}{b}}{c}}",
    r"\sqrt{\frac{\frac{a}{b}}{\frac{c}{d}}}",
    r"\sqrt{\frac{\frac{\frac{a}{b}}{c}}{\frac{d}{\frac{e}{f}}}}",
    r"\sqrt{\frac{\frac{\frac{\frac{a}{b}}{c}}{d}}{\frac{e}{\frac{f}{\frac{g}{h}}}}}",
    r"x^{\sqrt{\frac{a}{b}}}",
    r"x^{\sqrt{\frac{\frac{a}{b}}{c}}}",
    r"x^{y^{\sqrt{a}}}",
    r"x^{y^{\sqrt{b^2}}}",
    r"x^{y^{\sqrt{\frac{a}{b}}}}",
    r"\sqrt{\sqrt{x}}",
    r"x^{y^{\sqrt{\frac{\frac{a}{b}}{c}}}}",
]

with tempfile.TemporaryDirectory() as tmp:
    directory = Path(tmp)
    download_katex(directory)
    shutil.copy(PAGE, directory / "index.html")
    (directory / "inputs.json").write_text(json.dumps(INPUTS))
    results = measure_in_browser(directory)

entries = [entry(input, results[input]) for input in INPUTS]


HEADER = """// Generated by scripts/measure.py.

export type Measurement = {
  width: number;
  height: number;
  depth: number;
  glyphs: [char: string, x: number, y: number, size: number][];
  rules?: [x: number, y: number, width: number, thickness: number][];
  roots?: [x: number, y: number, size: number][];
};
"""

OUTPUT.write_text(
    HEADER
    + "\n// prettier-ignore\nexport const KATEX: Record<string, Measurement> = {\n"
    + "\n".join(entries)
    + "\n};\n"
)
