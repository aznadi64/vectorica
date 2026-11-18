export type Font = 'upright' | 'italic';

export type Kind = 'ord' | 'op' | 'bin' | 'rel' | 'open' | 'close' | 'punct' | 'inner';

export type MathNode =
  | { type: 'symbol'; char: string; font: Font; kind: Kind }
  | { type: 'word'; text: string; kind: Kind; mode: 'math' | 'text' }
  | { type: 'operator'; text: string; symbol: boolean; limits: boolean }
  | { type: 'space'; width: number; unit: SpaceUnit }
  | { type: 'group'; children: MathNode[] }
  | { type: 'scripts'; base: MathNode; sup: MathNode | null; sub: MathNode | null }
  | { type: 'frac'; numerator: MathNode; denominator: MathNode }
  | { type: 'sqrt'; body: MathNode }
  | { type: 'vec'; body: MathNode };

export type NodeOf<T extends MathNode['type']> = Extract<MathNode, { type: T }>;

const CHARACTERS: Record<string, [string, Kind]> = {
  '+': ['+', 'bin'],
  '-': ['−', 'bin'],
  '*': ['*', 'bin'],
  '/': ['/', 'ord'],
  '|': ['|', 'ord'],
  '.': ['.', 'ord'],
  '=': ['=', 'rel'],
  '<': ['<', 'rel'],
  '>': ['>', 'rel'],
  ':': [':', 'rel'],
  ',': [',', 'punct'],
  ';': [';', 'punct'],
  '!': ['!', 'close'],
  '?': ['?', 'close'],
  '(': ['(', 'open'],
  '[': ['[', 'open'],
  ')': [')', 'close'],
  ']': [']', 'close'],
};

const GREEK: Record<string, string> = {
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  delta: 'δ',
  epsilon: 'ϵ',
  varepsilon: 'ε',
  zeta: 'ζ',
  eta: 'η',
  theta: 'θ',
  vartheta: 'ϑ',
  iota: 'ι',
  kappa: 'κ',
  lambda: 'λ',
  mu: 'μ',
  nu: 'ν',
  xi: 'ξ',
  pi: 'π',
  rho: 'ρ',
  sigma: 'σ',
  tau: 'τ',
  upsilon: 'υ',
  phi: 'ϕ',
  varphi: 'φ',
  chi: 'χ',
  psi: 'ψ',
  omega: 'ω',
};

const SYMBOLS: Record<string, [string, Kind]> = {
  Gamma: ['Γ', 'ord'],
  Delta: ['Δ', 'ord'],
  Theta: ['Θ', 'ord'],
  Lambda: ['Λ', 'ord'],
  Xi: ['Ξ', 'ord'],
  Pi: ['Π', 'ord'],
  Sigma: ['Σ', 'ord'],
  Upsilon: ['Υ', 'ord'],
  Phi: ['Φ', 'ord'],
  Psi: ['Ψ', 'ord'],
  Omega: ['Ω', 'ord'],
  infty: ['∞', 'ord'],
  partial: ['∂', 'ord'],
  nabla: ['∇', 'ord'],
  ldots: ['…', 'inner'],
  dots: ['…', 'inner'],
  '{': ['{', 'open'],
  '}': ['}', 'close'],
  cdot: ['⋅', 'bin'],
  times: ['×', 'bin'],
  div: ['÷', 'bin'],
  pm: ['±', 'bin'],
  to: ['→', 'rel'],
  rightarrow: ['→', 'rel'],
  leftarrow: ['←', 'rel'],
  leftrightarrow: ['↔', 'rel'],
  Rightarrow: ['⇒', 'rel'],
  implies: ['⇒', 'rel'],
  le: ['≤', 'rel'],
  leq: ['≤', 'rel'],
  ge: ['≥', 'rel'],
  geq: ['≥', 'rel'],
  approx: ['≈', 'rel'],
  in: ['∈', 'rel'],
};

const OPERATORS: Record<string, [symbol: string, limits: boolean]> = {
  int: ['∫', false],
  sum: ['∑', true],
  prod: ['∏', true],
};

const FUNCTIONS = [
  'sin',
  'cos',
  'tan',
  'cot',
  'sec',
  'csc',
  'arcsin',
  'arccos',
  'arctan',
  'sinh',
  'cosh',
  'tanh',
  'exp',
  'ln',
  'log',
];

const FUNCTIONS_WITH_LIMITS = ['lim', 'max', 'min', 'det', 'gcd'];

export const SPACE_WIDTH = 0.25;

type SpaceUnit = 'mu' | 'em' | 'quad';

const SPACES: Record<string, [width: number, unit: SpaceUnit]> = {
  ',': [3, 'mu'],
  ':': [4, 'mu'],
  ';': [5, 'mu'],
  '!': [-3, 'mu'],
  ' ': [SPACE_WIDTH, 'em'],
  quad: [1, 'quad'],
  qquad: [2, 'quad'],
};

// Matched in this order:
//   - commands (\frac)
//   - a backslash and one character (\{)
//   - runs of whitespace
//   - single characters
//  u flag makes . match a whole code point, not half of a surrogate pair.
function tokenize(input: string): string[] {
  return input.match(/\\[a-zA-Z]+|\\.|\s+|./gu) ?? [];
}

export function parseMath(input: string): MathNode {
  const tokens = tokenize(input);
  let i = 0;

  let latinFont: Font = 'italic';

  const isSpace = (token: string | undefined) => token !== undefined && /^\s+$/.test(token);

  function peek() {
    while (isSpace(tokens[i])) {
      i++;
    }

    return tokens[i];
  }

  function next() {
    peek();
    return tokens[i++];
  }

  function expect(token: string) {
    if (next() !== token) {
      throw new Error(`Expected "${token}"`);
    }
  }

  function list(): MathNode[] {
    const nodes: MathNode[] = [];

    while (peek() !== undefined && peek() !== '}') {
      const token = peek();

      if (token === '^' || token === '_' || token === "'") {
        const base = nodes.pop() ?? { type: 'group', children: [] };
        nodes.push(scripts(base));
      } else {
        nodes.push(atom());
      }
    }

    return nodes;
  }

  function scripts(base: MathNode): MathNode {
    let sup: MathNode | null = null;
    let sub: MathNode | null = null;
    let primes = '';

    while (true) {
      const token = peek();

      if (token === "'") {
        next();
        primes += '′';
      } else if (token === '^' && sup === null) {
        next();
        sup = argument();
      } else if (token === '_' && sub === null) {
        next();
        sub = argument();
      } else {
        break;
      }
    }

    if (primes) {
      const prime: MathNode = { type: 'word', text: primes, kind: 'ord', mode: 'math' };
      sup = sup ? { type: 'group', children: [prime, sup] } : prime;
    }

    return { type: 'scripts', base, sup, sub };
  }

  function argument(): MathNode {
    if (peek() === '{') {
      next();
      const children = list();
      expect('}');
      return { type: 'group', children };
    }

    if (peek() === undefined || peek() === '}') {
      throw new Error('Missing argument');
    }

    return atom();
  }

  function text(): MathNode {
    expect('{');

    let result = '';

    while (tokens[i] !== '}') {
      if (tokens[i] === undefined) {
        throw new Error('Expected "}"');
      }

      result += tokens[i++].replace(/\s+/g, ' ');
    }

    i++;
    return { type: 'word', text: result, kind: 'ord', mode: 'text' };
  }

  function mathrm(): MathNode {
    const outerFont = latinFont;
    latinFont = 'upright';
    const body = argument();
    latinFont = outerFont;

    const isOneAtom = body.type === 'group' && body.children.length === 1;
    return isOneAtom ? body.children[0] : body;
  }

  function atom(): MathNode {
    const token = next();

    if (token === '{') {
      const children = list();
      expect('}');
      return { type: 'group', children };
    }

    if (/^[a-zA-Z]$/.test(token)) {
      return { type: 'symbol', char: token, font: latinFont, kind: 'ord' };
    }

    if (/^\d$/.test(token)) {
      return { type: 'symbol', char: token, font: 'upright', kind: 'ord' };
    }

    if (Object.hasOwn(CHARACTERS, token)) {
      const [char, kind] = CHARACTERS[token];
      return { type: 'symbol', char, font: 'upright', kind };
    }

    if (!token.startsWith('\\')) {
      throw new Error(`Unexpected "${token}"`);
    }

    const name = token.slice(1);

    if (Object.hasOwn(GREEK, name)) {
      return { type: 'symbol', char: GREEK[name], font: 'italic', kind: 'ord' };
    }

    if (Object.hasOwn(SYMBOLS, name)) {
      const [char, kind] = SYMBOLS[name];
      return { type: 'symbol', char, font: 'upright', kind };
    }

    if (Object.hasOwn(SPACES, name)) {
      const [width, unit] = SPACES[name];
      return { type: 'space', width, unit };
    }

    if (Object.hasOwn(OPERATORS, name)) {
      const [symbol, limits] = OPERATORS[name];
      return { type: 'operator', text: symbol, symbol: true, limits };
    }

    if (FUNCTIONS.includes(name)) {
      return { type: 'operator', text: name, symbol: false, limits: false };
    }

    if (FUNCTIONS_WITH_LIMITS.includes(name)) {
      return { type: 'operator', text: name, symbol: false, limits: true };
    }

    switch (name) {
      case 'frac':
        return { type: 'frac', numerator: argument(), denominator: argument() };
      case 'sqrt':
        if (peek() === '[') {
          throw new Error('Roots other than square roots are not supported');
        }

        return { type: 'sqrt', body: argument() };
      case 'vec':
        return { type: 'vec', body: argument() };
      case 'text':
        return text();
      case 'mathrm':
        return mathrm();
    }

    throw new Error(`Unknown command "${token}"`);
  }

  const children = list();

  if (peek() !== undefined) {
    throw new Error(`Unexpected "${peek()}"`);
  }

  return { type: 'group', children };
}
