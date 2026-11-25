import { describe, expect, test } from 'vitest';
import { ITALIC, LARGE_OPERATORS, SMALL_OPERATORS, UPRIGHT } from './glyphs';
import { layoutMath, type Box, type LayoutItem } from './layout';
import { KATEX, type Measurement } from './measurements';
import { parseMath } from './parse';

describe('parseMath', () => {
  test.each([
    '',
    'A',
    'f(x) = x^2 + 1',
    'x_1, x_2',
    "f'(x)",
    'x^{n+1}_k',
    '\\frac{1}{2}',
    '\\sqrt{x^2 + y^2}',
    '\\vec{v}',
    '\\vec{AB}',
    '\\alpha + \\beta \\cdot \\pi',
    '\\sin(x) \\to \\infty',
    '\\text{area } A',
    'e^{-x^2}',
    'a \\, b \\quad c',
    '\\{ x \\}',
  ])('accepts %j', (input) => {
    expect(() => parseMath(input)).not.toThrow();
  });

  test.each(['{', '}', 'x^', '\\frac{1}', '\\foo', '\\text{a', '#', '\\sqrt[3]{x}'])('rejects %j', (input) => {
    expect(() => parseMath(input)).toThrow();
  });
});

const TOLERANCE = 0.0001;

const characterOfPath = new Map<string, string>();

for (const table of [UPRIGHT, ITALIC, SMALL_OPERATORS, LARGE_OPERATORS]) {
  for (const [char, glyph] of Object.entries(table)) {
    characterOfPath.set(glyph[4], char);
  }
}

function readingOrder(ax: number, ay: number, bx: number, by: number): number {
  const xDifference = Math.round(ax * 1000) - Math.round(bx * 1000);
  return xDifference !== 0 ? xDifference : ay - by;
}

const sortGlyphs = (glyphs: Measurement['glyphs']) =>
  glyphs.toSorted(([, ax, ay], [, bx, by]) => readingOrder(ax, ay, bx, by));

const sortRules = (rules: Measurement['rules'] = []) =>
  rules.toSorted(([ax, ay], [bx, by]) => readingOrder(ax, ay, bx, by));

const sortRoots = (roots: Measurement['roots'] = []) =>
  roots.toSorted(([ax, ay], [bx, by]) => readingOrder(ax, ay, bx, by));

type ItemOfType<T> = Extract<LayoutItem, { type: T }>;

function itemsOfType<T extends LayoutItem['type']>(box: Box, type: T): ItemOfType<T>[] {
  return box.items.filter((item): item is ItemOfType<T> => item.type === type);
}

function measure(box: Box): Measurement {
  const glyphs: Measurement['glyphs'] = [];
  const rules: NonNullable<Measurement['rules']> = [];
  const roots: NonNullable<Measurement['roots']> = [];

  for (const item of box.items) {
    if (item.type === 'rect') {
      rules.push([item.x, item.y, item.width, item.height]);
    }

    if (item.type !== 'glyph') {
      continue;
    }

    const char = characterOfPath.get(item.path);

    if (char === undefined) {
      roots.push([item.x, item.y, item.size]);
    } else {
      glyphs.push([char, item.x, item.y, item.size]);
    }
  }

  const { width, height, depth } = box;
  return { width, height, depth, glyphs, rules, roots };
}

function differences(actual: Measurement, expected: Measurement): string[] {
  const result: string[] = [];

  const compare = (name: string, value: number, katex: number) => {
    if (Math.abs(value - katex) > TOLERANCE) {
      result.push(`${name} is ${value.toFixed(4)}, KaTeX has ${katex}`);
    }
  };

  compare('width', actual.width, expected.width);
  compare('height', actual.height, expected.height);
  compare('depth', actual.depth, expected.depth);

  const actualGlyphs = sortGlyphs(actual.glyphs);
  const expectedGlyphs = sortGlyphs(expected.glyphs);

  const actualCharacters = actualGlyphs.map(([char]) => char).join(' ');
  const expectedCharacters = expectedGlyphs.map(([char]) => char).join(' ');

  if (actualCharacters !== expectedCharacters) {
    result.push(`glyphs are ${actualCharacters}, KaTeX has ${expectedCharacters}`);
    return result;
  }

  actualGlyphs.forEach(([char, x, y, size], index) => {
    const [, katexX, katexY, katexSize] = expectedGlyphs[index];
    compare(`${char} x`, x, katexX);
    compare(`${char} y`, y, katexY);
    compare(`${char} size`, size, katexSize);
  });

  const actualRules = sortRules(actual.rules);
  const expectedRules = sortRules(expected.rules);

  if (actualRules.length !== expectedRules.length) {
    result.push(`${actualRules.length} fraction bars, KaTeX has ${expectedRules.length}`);
    return result;
  }

  actualRules.forEach(([x, y, width, thickness], index) => {
    const [katexX, katexY, katexWidth, katexThickness] = expectedRules[index];
    const bar = `bar ${index + 1}`;
    compare(`${bar} x`, x, katexX);
    compare(`${bar} y`, y, katexY);
    compare(`${bar} width`, width, katexWidth);
    compare(`${bar} thickness`, thickness, katexThickness);
  });

  const actualRoots = sortRoots(actual.roots);
  const expectedRoots = sortRoots(expected.roots);

  if (actualRoots.length !== expectedRoots.length) {
    result.push(`${actualRoots.length} root signs, KaTeX has ${expectedRoots.length}`);
    return result;
  }

  actualRoots.forEach(([x, y, size], index) => {
    const [katexX, katexY, katexSize] = expectedRoots[index];
    const root = `root sign ${index + 1}`;
    compare(`${root} x`, x, katexX);
    compare(`${root} y`, y, katexY);
    compare(`${root} size`, size, katexSize);
  });

  return result;
}

describe('layoutMath', () => {
  const width = (input: string) => layoutMath(input).width;

  test('empty input is empty', () => {
    expect(layoutMath('')).toEqual({ width: 0, height: 0, depth: 0, italic: 0, items: [] });
  });

  test('spaces in the input are ignored', () => {
    expect(width('a+b')).toBe(width('a + b'));
  });

  test.each(Object.entries(KATEX))('matches KaTeX: %s', (input, expected) => {
    expect(differences(measure(layoutMath(input)), expected)).toEqual([]);
  });

  test('the \\vec arrow spans its argument, above it', () => {
    const body = layoutMath('AB');
    const box = layoutMath('\\vec{AB}');
    const [shaft] = itemsOfType(box, 'rect');
    const [head] = itemsOfType(box, 'polygon');
    const [tip] = head.points;

    expect(box.width).toBe(body.width);
    expect(tip[0]).toBe(box.width);
    expect(shaft.y).toBeGreaterThan(body.height);
  });

  test.each(['\\sqrt{x}', '\\sqrt{\\frac{a}{b}}', '\\sqrt{\\sum_{n=1}^{\\infty}}'])(
    'the line of %s ends at the right edge',
    (input) => {
      const box = layoutMath(input);
      const [sign] = itemsOfType(box, 'glyph').filter((item) => !characterOfPath.has(item.path));
      const lineEnds = [...sign.path.matchAll(/H([\d.]+)/g)].map(([, x]) => Number(x));
      const lineEnd = sign.x + (Math.max(...lineEnds) * sign.size) / 1000;

      expect(Math.abs(lineEnd - box.width)).toBeLessThan(TOLERANCE);
    },
  );

  test('unsupported characters inside text are rejected', () => {
    expect(() => layoutMath('\\text{#}')).toThrow();
  });
});
