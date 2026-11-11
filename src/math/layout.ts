import type { Coord } from '../types';
import { ITALIC, LARGE_OPERATORS, SMALL_OPERATORS, UPRIGHT } from './glyphs';
import { parseMath, SPACE_WIDTH, type Kind, type MathNode, type NodeOf } from './parse';

export type LayoutItem =
  | { type: 'glyph'; path: string; x: number; y: number; size: number }
  | { type: 'rect'; x: number; y: number; width: number; height: number }
  | { type: 'polygon'; points: Coord[] }
  | { type: 'polyline'; points: Coord[]; thickness: number };

export type Box = {
  width: number;
  height: number;
  depth: number;
  italic: number;
  items: LayoutItem[];
};

const DISPLAY = 0;
const TEXT = 1;
const SCRIPT = 2;
const SCRIPTSCRIPT = 3;

type Level = typeof DISPLAY | typeof TEXT | typeof SCRIPT | typeof SCRIPTSCRIPT;

type Style = { level: Level; cramped: boolean };

const DISPLAY_STYLE: Style = { level: DISPLAY, cramped: false };

const SIZES: Record<Level, number> = {
  [DISPLAY]: 1,
  [TEXT]: 1,
  [SCRIPT]: 0.7,
  [SCRIPTSCRIPT]: 0.5,
};

const NEXT_LEVEL: Record<Level, Level> = {
  [DISPLAY]: TEXT,
  [TEXT]: SCRIPT,
  [SCRIPT]: SCRIPTSCRIPT,
  [SCRIPTSCRIPT]: SCRIPTSCRIPT,
};

const scriptLevel = (style: Style): Level => (style.level <= TEXT ? SCRIPT : SCRIPTSCRIPT);

const sup = (style: Style): Style => ({ level: scriptLevel(style), cramped: style.cramped });
const sub = (style: Style): Style => ({ level: scriptLevel(style), cramped: true });
const numerator = (style: Style): Style => ({ level: NEXT_LEVEL[style.level], cramped: style.cramped });
const denominator = (style: Style): Style => ({ level: NEXT_LEVEL[style.level], cramped: true });
const cramp = (style: Style): Style => ({ ...style, cramped: true });

// TeX's Computer Modern font parameters σ5–σ22 (cmsy10, cmsy7, cmsy5) and ξ8
// (cmex10, cmex7), as copied in KaTeX's fontMetrics.ts.
const METRICS = {
  xHeight: [0.431, 0.431, 0.431],
  quad: [1, 1.171, 1.472],
  num1: [0.677, 0.732, 0.925],
  num2: [0.394, 0.384, 0.387],
  denom1: [0.686, 0.752, 1.025],
  denom2: [0.345, 0.344, 0.532],
  sup1: [0.413, 0.503, 0.504],
  sup2: [0.363, 0.431, 0.404],
  sup3: [0.289, 0.286, 0.294],
  sub1: [0.15, 0.143, 0.2],
  sub2: [0.247, 0.286, 0.4],
  supDrop: [0.386, 0.353, 0.494],
  subDrop: [0.05, 0.071, 0.1],
  axisHeight: [0.25, 0.25, 0.25],
  ruleThickness: [0.04, 0.049, 0.049],
  sqrtRuleThickness: [0.04, 0.04, 0.04], // KaTeX's own
  bigOpSpacing1: [0.111, 0.111, 0.111],
  bigOpSpacing2: [0.166, 0.166, 0.166],
  bigOpSpacing3: [0.2, 0.2, 0.2],
  bigOpSpacing4: [0.6, 0.611, 0.611],
  bigOpSpacing5: [0.1, 0.143, 0.143],
};

const METRICS_COLUMN: Record<Level, number> = {
  [DISPLAY]: 0,
  [TEXT]: 0,
  [SCRIPT]: 1,
  [SCRIPTSCRIPT]: 2,
};

const size = (style: Style) => SIZES[style.level];

const metric = (name: keyof typeof METRICS, style: Style) => METRICS[name][METRICS_COLUMN[style.level]] * size(style);

const mu = (count: number, style: Style) => (count / 18) * metric('quad', style);

const SCRIPT_SPACE = 0.05;
const NULL_DELIMITER = 0.12;
const SQRT_WIDTH = 0.833;
const VEC_MIN_WIDTH = 0.7;
const VEC_GAP = 0.2;
const VEC_INSET = 0.08;
const THIN = 3;
const MEDIUM = 4;
const THICK = 5;

type Spacing = Partial<Record<Kind, Partial<Record<Kind, number>>>>;

const SPACING: Spacing = {
  ord: { op: THIN, bin: MEDIUM, rel: THICK, inner: THIN },
  op: { ord: THIN, op: THIN, rel: THICK, inner: THIN },
  bin: { ord: MEDIUM, op: MEDIUM, open: MEDIUM, inner: MEDIUM },
  rel: { ord: THICK, op: THICK, open: THICK, inner: THICK },
  close: { op: THIN, bin: MEDIUM, rel: THICK, inner: THIN },
  punct: { ord: THIN, op: THIN, rel: THICK, open: THIN, close: THIN, punct: THIN, inner: THIN },
  inner: { ord: THIN, op: THIN, bin: MEDIUM, rel: THICK, open: THIN, punct: THIN, inner: THIN },
};

const TIGHT_SPACING: Spacing = {
  ord: { op: THIN },
  op: { ord: THIN, op: THIN },
  close: { op: THIN },
  inner: { op: THIN },
};

const empty = (): Box => ({ width: 0, height: 0, depth: 0, italic: 0, items: [] });

function move(item: LayoutItem, dx: number, dy: number): LayoutItem {
  switch (item.type) {
    case 'glyph':
    case 'rect':
      return { ...item, x: item.x + dx, y: item.y + dy };
    case 'polygon':
    case 'polyline':
      return { ...item, points: item.points.map(([x, y]) => [x + dx, y + dy]) };
  }
}

function place(target: Box, box: Box, x: number, y: number) {
  target.items.push(...box.items.map((item) => move(item, x, y)));
  target.height = Math.max(target.height, box.height + y);
  target.depth = Math.max(target.depth, box.depth - y);
}

function append(target: Box, box: Box) {
  place(target, box, target.width, 0);
  target.width += box.width;
}

const GLYPH_TABLES = {
  upright: UPRIGHT,
  italic: ITALIC,
  smallOperator: SMALL_OPERATORS,
  largeOperator: LARGE_OPERATORS,
};

type GlyphFont = keyof typeof GLYPH_TABLES;

function glyph(char: string, font: GlyphFont, scale: number, mode: 'math' | 'text' = 'math'): Box {
  const table = GLYPH_TABLES[font];

  if (!Object.hasOwn(table, char)) {
    throw new Error(`Unsupported character "${char}"`);
  }

  const [width, height, depth, fontItalic, path] = table[char];
  const italic = mode === 'math' ? fontItalic : 0;

  const toEms = (thousandths: number) => (thousandths / 1000) * scale;

  return {
    width: toEms(width + italic),
    height: toEms(height),
    depth: toEms(depth),
    italic: toEms(italic),
    items: [{ type: 'glyph', path, x: 0, y: 0, size: scale }],
  };
}

function word(text: string, mode: 'math' | 'text', scale: number): Box {
  const box = empty();

  for (const char of text) {
    if (char === ' ') {
      box.width += SPACE_WIDTH * scale;
      continue;
    }

    append(box, glyph(char, 'upright', scale, mode));
  }

  return box;
}

function kindOf(node: MathNode): Kind {
  switch (node.type) {
    case 'symbol':
    case 'word':
      return node.kind;
    case 'operator':
      return 'op';
    case 'scripts':
      return kindOf(node.base);
    default:
      return 'ord';
  }
}

const BEFORE_NO_LEFT_OPERAND: (Kind | 'none')[] = ['none', 'bin', 'op', 'rel', 'open', 'punct'];
const AFTER_NO_RIGHT_OPERAND: Kind[] = ['rel', 'close', 'punct'];

function kinds(nodes: MathNode[]): (Kind | null)[] {
  const result: (Kind | null)[] = [];

  nodes.forEach((node, index) => {
    if (node.type === 'space') {
      result.push(null);
      return;
    }

    const kind = kindOf(node);
    const previous = result.findLast((kind) => kind !== null) ?? 'none';
    const next = nodes.slice(index + 1).find((node) => node.type !== 'space');

    const hasNoLeftOperand = BEFORE_NO_LEFT_OPERAND.includes(previous);
    const hasNoRightOperand = next === undefined || AFTER_NO_RIGHT_OPERAND.includes(kindOf(next));

    result.push(kind === 'bin' && (hasNoLeftOperand || hasNoRightOperand) ? 'ord' : kind);
  });

  return result;
}

function row(nodes: MathNode[], style: Style): Box {
  const box = empty();
  const nodeKinds = kinds(nodes);
  const spacing = style.level <= TEXT ? SPACING : TIGHT_SPACING;
  let previous: Kind | null = null;

  nodes.forEach((node, index) => {
    const kind = nodeKinds[index];

    if (previous && kind) {
      box.width += mu(spacing[previous]?.[kind] ?? 0, style);
    }

    const part = layoutNode(node, style);
    append(box, part);
    box.italic = part.italic;

    if (kind) {
      previous = kind;
    }
  });

  return box;
}

function isCharacter(node: MathNode): boolean {
  if (node.type === 'group') {
    return node.children.length === 1 && isCharacter(node.children[0]);
  }

  return node.type === 'symbol';
}

function scripts(node: NodeOf<'scripts'>, style: Style): Box {
  if (node.base.type === 'operator' && node.base.limits && style.level === DISPLAY) {
    return limits(node.base, node.sup, node.sub, style);
  }

  const base = layoutNode(node.base, style);
  const supStyle = sup(style);
  const subStyle = sub(style);
  const supBox = node.sup && layoutNode(node.sup, supStyle);
  const subBox = node.sub && layoutNode(node.sub, subStyle);

  const character = isCharacter(node.base);
  const xHeight = metric('xHeight', style);

  let supShift = supBox && !character ? base.height - metric('supDrop', supStyle) : 0;
  let subShift = subBox && !character ? base.depth + metric('subDrop', subStyle) : 0;

  const minSupShift = metric(style.cramped ? 'sup3' : style.level === DISPLAY ? 'sup1' : 'sup2', style);

  if (supBox) {
    supShift = Math.max(supShift, minSupShift, supBox.depth + 0.25 * xHeight);
  }

  if (subBox && !supBox) {
    subShift = Math.max(subShift, metric('sub1', style), subBox.height - 0.8 * xHeight);
  }

  if (subBox && supBox) {
    subShift = Math.max(subShift, metric('sub2', style));
    const gap = 4 * metric('ruleThickness', style);
    if (supShift - supBox.depth - (subBox.height - subShift) < gap) {
      subShift = gap - (supShift - supBox.depth) + subBox.height;
      const psi = 0.8 * xHeight - (supShift - supBox.depth);
      if (psi > 0) {
        supShift += psi;
        subShift -= psi;
      }
    }
  }

  const box = empty();
  place(box, base, 0, 0);
  box.width = base.width;

  let width = 0;

  if (supBox) {
    place(box, supBox, base.width, supShift);
    width = supBox.width + SCRIPT_SPACE;
  }

  if (subBox) {
    const isSymbol = node.base.type === 'symbol' || (node.base.type === 'operator' && node.base.symbol);
    const pullBack = isSymbol ? base.italic : 0;
    place(box, subBox, base.width - pullBack, -subShift);
    width = Math.max(width, subBox.width - pullBack + SCRIPT_SPACE);
  }

  box.width += width;
  return box;
}

function operatorBase(node: NodeOf<'operator'>, style: Style) {
  if (!node.symbol) {
    const base = word(node.text, 'math', size(style));
    return { base, raise: 0 };
  }

  const font = style.level === DISPLAY ? 'largeOperator' : 'smallOperator';
  const base = glyph(node.text, font, size(style));
  const center = (base.height - base.depth) / 2;
  const raise = metric('axisHeight', style) - center;

  return { base, raise };
}

function operator(node: NodeOf<'operator'>, style: Style): Box {
  const { base, raise } = operatorBase(node, style);
  const items = base.items.map((item) => move(item, 0, raise));
  return { ...base, items };
}

function limits(node: NodeOf<'operator'>, upper: MathNode | null, lower: MathNode | null, style: Style): Box {
  const { base, raise } = operatorBase(node, style);

  const parts: [Box, number][] = [[base, raise]];

  if (upper) {
    const upperBox = layoutNode(upper, sup(style));
    const gap = Math.max(metric('bigOpSpacing1', style), metric('bigOpSpacing3', style) - upperBox.depth);
    const baseline = raise + base.height + gap + upperBox.depth;
    parts.push([upperBox, baseline]);
  }

  if (lower) {
    const lowerBox = layoutNode(lower, sub(style));
    const gap = Math.max(metric('bigOpSpacing2', style), metric('bigOpSpacing4', style) - lowerBox.height);
    const baseline = raise - base.depth - gap - lowerBox.height;
    parts.push([lowerBox, baseline]);
  }

  const box = empty();
  box.width = Math.max(...parts.map(([part]) => part.width));

  for (const [part, baseline] of parts) {
    place(box, part, (box.width - part.width) / 2, baseline);
  }

  if (upper) {
    box.height += metric('bigOpSpacing5', style);
  }

  if (lower) {
    box.depth += metric('bigOpSpacing5', style);
  }

  return box;
}

function frac(node: NodeOf<'frac'>, style: Style): Box {
  const top = layoutNode(node.numerator, numerator(style));
  const bottom = layoutNode(node.denominator, denominator(style));

  const thickness = metric('ruleThickness', style);
  const axis = metric('axisHeight', style);
  const display = style.level === DISPLAY;

  let numShift = metric(display ? 'num1' : 'num2', style);
  let denomShift = metric(display ? 'denom1' : 'denom2', style);
  const clearance = display ? 3 * thickness : thickness;

  const numGap = numShift - top.depth - (axis + thickness / 2);
  const denomGap = axis - thickness / 2 - (bottom.height - denomShift);

  if (numGap < clearance) {
    numShift += clearance - numGap;
  }

  if (denomGap < clearance) {
    denomShift += clearance - denomGap;
  }

  const inner = Math.max(top.width, bottom.width);
  const box = empty();
  box.width = inner + 2 * NULL_DELIMITER;

  place(box, top, NULL_DELIMITER + (inner - top.width) / 2, numShift);
  place(box, bottom, NULL_DELIMITER + (inner - bottom.width) / 2, -denomShift);

  box.items.push({
    type: 'rect',
    x: NULL_DELIMITER,
    y: axis - thickness / 2,
    width: inner,
    height: thickness,
  });

  return box;
}

function sqrt(node: NodeOf<'sqrt'>, style: Style): Box {
  const body = layoutNode(node.body, cramp(style));

  const theta = metric('ruleThickness', style);
  const phi = style.level === DISPLAY ? metric('xHeight', style) : theta;
  const ruleWidth = metric('sqrtRuleThickness', style);
  let clearance = theta + phi / 4;

  const total = body.height + body.depth;
  const signHeight = Math.max(total + clearance + theta, size(style));
  const signDepth = signHeight - ruleWidth;

  if (signDepth > total + clearance) {
    clearance = (clearance + signDepth - total) / 2;
  }

  const top = body.height + clearance + ruleWidth;
  const bottom = top - signHeight;
  const line = top - ruleWidth / 2;
  const sign = SQRT_WIDTH * size(style);

  const box = empty();
  box.width = sign + body.width;
  box.height = top + ruleWidth;
  box.depth = -bottom;

  box.items.push({
    type: 'polyline',
    thickness: ruleWidth,
    points: [
      [0.1 * sign, bottom + 0.45 * signHeight],
      [0.25 * sign, bottom + 0.52 * signHeight],
      [0.5 * sign, bottom],
      [0.95 * sign, line],
      [box.width, line],
    ],
  });

  place(box, body, sign, 0);
  return box;
}

function vec(node: NodeOf<'vec'>, style: Style): Box {
  const body = layoutNode(node.body, cramp(style));
  const thickness = metric('ruleThickness', style);
  const length = 6 * thickness;
  const halfWidth = 3 * thickness;

  const box = empty();
  box.width = Math.max(body.width, VEC_MIN_WIDTH * size(style));
  place(box, body, (box.width - body.width) / 2, 0);

  const y = Math.max(body.height, metric('xHeight', style)) + VEC_GAP * size(style);
  const start = VEC_INSET * size(style);
  const end = box.width;

  box.items.push(
    {
      type: 'rect',
      x: start,
      y: y - thickness / 2,
      width: end - length - start,
      height: thickness,
    },
    {
      type: 'polygon',
      points: [
        [end, y],
        [end - length, y + halfWidth],
        [end - length, y - halfWidth],
      ],
    },
  );

  box.height = Math.max(box.height, y + halfWidth);
  return box;
}

function spaceWidth(node: NodeOf<'space'>, style: Style): number {
  switch (node.unit) {
    case 'mu':
      return mu(node.width, style);
    case 'em':
      return node.width * size(style);
    case 'quad':
      return node.width;
  }
}

function layoutNode(node: MathNode, style: Style): Box {
  switch (node.type) {
    case 'symbol':
      return glyph(node.char, node.font, size(style));
    case 'word':
      return word(node.text, node.mode, size(style));
    case 'operator':
      return operator(node, style);
    case 'space':
      return { ...empty(), width: spaceWidth(node, style) };
    case 'group':
      return row(node.children, style);
    case 'scripts':
      return scripts(node, style);
    case 'frac':
      return frac(node, style);
    case 'sqrt':
      return sqrt(node, style);
    case 'vec':
      return vec(node, style);
  }
}

export function layoutMath(input: string): Box {
  return layoutNode(parseMath(input), DISPLAY_STYLE);
}

export function tryLayoutMath(input: string): Box | null {
  try {
    return layoutMath(input);
  } catch {
    return null;
  }
}
