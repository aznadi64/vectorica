import { describe, expect, it } from 'vitest';
import { parse, tryParse } from './parser';

// Finite results may differ in the last bits when the parser and the expected
// function do the same math in a different order.
function equal(actual: number, expected: number) {
  const RELATIVE_TOLERANCE = 1e-12;
  if (Number.isFinite(expected)) {
    const allowedDifference = RELATIVE_TOLERANCE * Math.max(1, Math.abs(expected));
    expect(Math.abs(actual - expected)).toBeLessThanOrEqual(allowedDifference);
  } else {
    expect(actual).toBe(expected);
  }
}

const validExpressions: Record<string, (x: number) => number> = {
  '1': () => 1,
  '-1': () => -1,
  '.5': () => 0.5,
  'x^3': (x) => x ** 3,
  '-x^2': (x) => -(x ** 2),
  '3^x^2': (x) => 3 ** (x ** 2),
  '2^-x': (x) => 2 ** -x,
  'e-3': () => Math.E - 3,
  'pi-3': () => Math.PI - 3,
  '1 - 2 - 3': () => -4,
  '8 / 4 / 2': () => 1,
  '2 + 3 * 4': () => 14,
  '(2 + 3) * 4': () => 20,
  '+x': (x) => x,
  '-(x)': (x) => -x,
  '--x': (x) => x,
  '  x  ': (x) => x,
  '((x))': (x) => x,
  '1 / (x + 1)': (x) => 1 / (x + 1),
  '1 / x': (x) => 1 / x,
  '2 * x + 3 * x': (x) => 5 * x,
  'cos(sin(x-3)-2*x)': (x) => Math.cos(Math.sin(x - 3) - 2 * x),
  'tan(exp(x-2*x^3))': (x) => Math.tan(Math.exp(x - 2 * x ** 3)),
  'sqrt(abs(x))': (x) => Math.sqrt(Math.abs(x)),
  'log(x + 1)': (x) => Math.log10(x + 1),
  'ln(x)': (x) => Math.log(x),
  'log10(x)': (x) => Math.log10(x),
  'log2(x)': (x) => Math.log2(x),
  'acosh(x + 1)': (x) => Math.acosh(x + 1),
  'sinh(x) * cosh(x)': (x) => Math.sinh(x) * Math.cosh(x),
  'ceil(sqrt(floor(x)))': (x) => Math.ceil(Math.sqrt(Math.floor(x))),
  'X - 1': (x) => x - 1,
  'Sin(X) + PI': (x) => Math.sin(x) + Math.PI,
  '5!': () => 120,
  '0!': () => 1,
  '-4!': () => -24,
  '(-4)!': () => NaN,
  '1.5!': () => NaN,
  '3!!': () => 720,
  '2^3!': () => 64,
  '18!': () => 6402373705728000,
  '22!': () => 1124000727777607680000,
  '100!': () => 9.332621544394415e157,
  '170!': () => 7.257415615307999e306,
  '171!': () => Infinity,
  '150! / 149!': () => 150,
  '1000000000!': () => Infinity,
  'log(0)': () => -Infinity,
};

describe('valid expressions', () => {
  for (const [input, expectedFunc] of Object.entries(validExpressions)) {
    it(`"${input}"`, () => {
      const parsedFunc = parse(input);
      for (let x = -5; x <= 5; x += 0.5) {
        equal(parsedFunc(x), expectedFunc(x));
      }
    });
  }
});

const invalidExpressions = [
  '',
  ' ',
  'f',
  'y',
  'cos x',
  'cos (x',
  'sin()',
  'x)',
  '(()',
  'x^',
  '^2',
  'x+',
  '1..',
  '..1',
  '.',
  '()',
  '1 2',
  '2 x',
  '+',
  '*',
  '1e3', // e means Math.E, scientific notation is not supported
  'toString',
  'String(x)',
];

describe('invalid expressions', () => {
  for (const input of invalidExpressions) {
    it(`"${input}"`, () => {
      expect(() => parse(input)).toThrow();
    });
  }
});

describe('tryParse', () => {
  it('returns the function for a valid expression', () => {
    expect(tryParse('x + 1')?.(2)).toBe(3);
  });

  it('returns null for an invalid expression', () => {
    expect(tryParse('x +')).toBeNull();
  });
});
