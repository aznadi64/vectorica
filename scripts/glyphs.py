import ast
import json
import subprocess
import tarfile
import tempfile
from pathlib import Path

from fontTools.pens.basePen import BasePen
from fontTools.pens.transformPen import TransformPen
from fontTools.svgLib.path import parse_path
from fontTools.ttLib import TTFont

KATEX_VERSION = "0.19.1"

OUTPUT = Path(__file__).parent.parent / "src" / "math" / "glyphs.ts"

LATIN = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
UPRIGHT = LATIN + "0123456789" + "ΓΔΘΛΞΠΣΥΦΨΩ" + "+−=<>()[]{}|,.:;!?'/*±×÷⋅→←↔⇒≤≥≈∞∂∇∈…′"
ITALIC = LATIN + "αβγδεζηθικλμνξοπρστυφχψωϑϕϵ"
OPERATORS = "∫∑∏"
SURDS = ["sqrtMain", "sqrtSize1", "sqrtSize2", "sqrtSize3", "sqrtSize4", "sqrtTall"]

SURD_DECIMALS = 4


def download_katex(dst):
    command = ["npm", "pack", f"katex@{KATEX_VERSION}", "--pack-destination", dst]
    subprocess.run(command, check=True, stdout=subprocess.DEVNULL)

    with tarfile.open(dst / f"katex-{KATEX_VERSION}.tgz") as archive:
        archive.extractall(dst, filter="data")

    return dst / "package"


def read_metrics(package):
    data = (package / "src" / "fontMetricsData.js").read_text()
    body = data[data.index("export default") + len("export default") :].strip().removesuffix(";")
    return ast.literal_eval(body)


def number_text(number):
    text = f"{number:.{SURD_DECIMALS}f}".rstrip("0").rstrip(".")
    return "0" if text == "-0" else text


def numbers_text(numbers):
    text = number_text(numbers[0])

    for number in numbers[1:]:
        separator = "" if number < 0 else " "
        text += separator + number_text(number)

    return text


class RelativePathPen(BasePen):
    def __init__(self, glyph_set, decimals=0):
        super().__init__(glyph_set)
        self.decimals = decimals
        self.commands = []
        self.position = (0, 0)
        self.contour_start = (0, 0)

    def rounded(self, point):
        x, y = point
        return (round(x, self.decimals), round(y, self.decimals))

    def add(self, command, *points):
        start_x, start_y = self.position
        rounded_points = [self.rounded(point) for point in points]
        offsets = []

        for x, y in rounded_points:
            offsets += [x - start_x, y - start_y]

        self.commands.append(command + numbers_text(offsets))
        self.position = rounded_points[-1]

    def _moveTo(self, pt):
        self.add("m", pt)
        self.contour_start = self.position

    def _lineTo(self, pt):
        start_x, start_y = self.position
        x, y = self.rounded(pt)

        if (x, y) == self.position:
            return

        if y == start_y:
            self.commands.append("h" + number_text(x - start_x))
            self.position = (x, y)
        elif x == start_x:
            self.commands.append("v" + number_text(y - start_y))
            self.position = (x, y)
        else:
            self.add("l", pt)

    def _qCurveToOne(self, pt1, pt2):
        self.add("q", pt1, pt2)

    def _curveToOne(self, pt1, pt2, pt3):
        self.add("c", pt1, pt2, pt3)

    def _closePath(self):
        self.commands.append("z")
        self.position = self.contour_start

    def path(self):
        return "".join(self.commands)


class SurdPen(RelativePathPen):
    def __init__(self):
        super().__init__(None, SURD_DECIMALS)
        self.contour_start_point = (0, 0)
        self.line_to_start = None

    def _moveTo(self, pt):
        super()._moveTo(pt)
        self.contour_start_point = pt

    def _closePath(self):
        if self.line_to_start == len(self.commands) - 1:
            self.commands.pop()

        super()._closePath()

    def _lineTo(self, pt):
        if pt == self.contour_start_point:
            self.line_to_start = len(self.commands)

        start_x, start_y = self.position
        x, y = self.rounded(pt)

        far = 40000

        to_line_end = start_x < far <= x
        from_line_end = x < far <= start_x
        is_stem = x == start_x and start_y < far <= y

        if (to_line_end or from_line_end) and y != start_y:
            raise SystemExit("A square root sign has a slanted line to or from the end of its line")

        if to_line_end:
            command = "H{lineEnd}"
        elif from_line_end:
            command = "H" + number_text(x)
        elif is_stem:
            command = "v{stem}"
        else:
            super()._lineTo(pt)
            return

        self.commands.append(command)
        self.position = (x, y)


def thousandths(ems):
    return f"{round(ems * 1000, 2):g}"


def table(name, font_path, chars, metrics):
    font = TTFont(font_path)
    cmap = font.getBestCmap()

    if cmap is None:
        raise SystemExit(f"{font_path.name} has no Unicode character map")

    glyphs = font.getGlyphSet()
    scale = 1000 / font["head"].unitsPerEm  # pyright: ignore[reportAttributeAccessIssue]

    entries = []

    for char in chars:
        glyph_name = cmap.get(ord(char))

        if glyph_name is None:
            raise SystemExit(f"{font_path.name} has no glyph for {char!r}")

        glyph = glyphs[glyph_name]
        code_point = str(ord(char))

        if code_point not in metrics:
            raise SystemExit(f"KaTeX has no metrics for {char!r} in {font_path.name}")

        depth, height, italic, _, _ = metrics[code_point]

        # We flip y so the paths are in SVG coordinates with the baseline at y = 0.
        pen = RelativePathPen(glyphs)
        glyph.draw(TransformPen(pen, (scale, 0, 0, -scale, 0, 0)))

        key = json.dumps(char, ensure_ascii=False)
        path = json.dumps(pen.path())
        width = str(round(glyph.width * scale))
        dimensions = [width, thousandths(height), thousandths(depth), thousandths(italic)]
        dimensions_text = ", ".join(dimensions)
        entries.append(f"  {key}: [{dimensions_text}, {path}],")

    header = f"// prettier-ignore\nexport const {name}: Record<string, Glyph> = "
    return header + "{\n" + "\n".join(entries) + "\n};"


def surd_table(package):
    tall_sign_height = 1000000

    SQRT_PATHS_SCRIPT = """
    const [svgGeometry, names, viewBoxHeight] = process.argv.slice(1);
    const { sqrtPath } = await import(svgGeometry);
    const paths = JSON.parse(names).map((name) => sqrtPath(name, 0, Number(viewBoxHeight)));
    console.log(JSON.stringify(paths));
    """

    svg_geometry = (package / "src" / "svgGeometry.ts").as_uri()
    arguments = [svg_geometry, json.dumps(SURDS), str(tall_sign_height)]
    command = ["node", "--no-warnings", "--input-type=module", "-e", SQRT_PATHS_SCRIPT, *arguments]
    output = subprocess.run(command, check=True, capture_output=True, text=True).stdout

    entries = []

    for name, katex_path in zip(SURDS, json.loads(output)):
        pen = SurdPen()
        parse_path(katex_path, pen)
        path = pen.path()

        if "{lineEnd}" not in path:
            raise SystemExit(f"KaTeX's {name} has no line over the radicand that we recognize")

        entries.append(f"  {name}: {json.dumps(path)},")

    return "// prettier-ignore\nexport const SURDS = {\n" + "\n".join(entries) + "\n};"


with tempfile.TemporaryDirectory() as tmp:
    package = download_katex(Path(tmp))
    fonts = package / "dist" / "fonts"
    metrics = read_metrics(package)

    tables = [
        table("UPRIGHT", fonts / "KaTeX_Main-Regular.ttf", UPRIGHT, metrics["Main-Regular"]),
        table("ITALIC", fonts / "KaTeX_Math-Italic.ttf", ITALIC, metrics["Math-Italic"]),
        table("SMALL_OPERATORS", fonts / "KaTeX_Size1-Regular.ttf", OPERATORS, metrics["Size1-Regular"]),
        table("LARGE_OPERATORS", fonts / "KaTeX_Size2-Regular.ttf", OPERATORS, metrics["Size2-Regular"]),
        surd_table(package),
    ]

OUTPUT.write_text(
    "// Generated by scripts/glyphs.py.\n\n"
    "export type Glyph = [width: number, height: number, depth: number, italic: number, path: string];\n\n"
    + "\n\n".join(tables)
    + "\n"
)
