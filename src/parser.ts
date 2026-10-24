type Func = (x: number) => number;

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
};

const FUNCTIONS: Record<string, Func> = {
  abs: Math.abs,
  acos: Math.acos,
  acosh: Math.acosh,
  asin: Math.asin,
  asinh: Math.asinh,
  atan: Math.atan,
  atanh: Math.atanh,
  cbrt: Math.cbrt,
  ceil: Math.ceil,
  cos: Math.cos,
  cosh: Math.cosh,
  exp: Math.exp,
  floor: Math.floor,
  ln: Math.log,
  log: Math.log10,
  log10: Math.log10,
  log2: Math.log2,
  sin: Math.sin,
  sinh: Math.sinh,
  sqrt: Math.sqrt,
  tan: Math.tan,
  tanh: Math.tanh,
};

const MAX_FINITE_FACTORIAL_N = 170;

const FACTORIALS: number[] = [1];

for (let n = 1; n <= MAX_FINITE_FACTORIAL_N; n++) {
  FACTORIALS.push(FACTORIALS[n - 1] * n);
}

function factorial(n: number): number {
  if (!Number.isInteger(n) || n < 0) {
    return NaN;
  }
  return FACTORIALS[n] ?? Infinity;
}

type CharTest = (c: string) => boolean;

const isWhitespace: CharTest = (c: string) => c.trim() === '';
const isDigit: CharTest = (c: string) => c >= '0' && c <= '9';
const isLetter: CharTest = (c: string) => c >= 'a' && c <= 'z';
const isNameCharacter: CharTest = (c: string) => isLetter(c) || isDigit(c) || c === '_';

function tokenize(input: string): string[] {
  const text = input.toLowerCase();
  const tokens: string[] = [];

  let position = 0;

  const skipWhile = (shouldSkip: CharTest) => {
    while (position < text.length && shouldSkip(text[position])) {
      position++;
    }
  };

  while (position < text.length) {
    const char = text[position];
    const tokenStart = position;

    if (isWhitespace(char)) {
      position++;
      continue;
    }

    const startsNumber = isDigit(char) || (char === '.' && isDigit(text[position + 1] ?? ''));

    if (startsNumber) {
      skipWhile(isDigit);
      if (text[position] === '.') {
        position++;
        skipWhile(isDigit);
      }
    } else if (isLetter(char)) {
      skipWhile(isNameCharacter);
    } else {
      position++;
    }

    tokens.push(text.slice(tokenStart, position));
  }

  return tokens;
}

// Throws if the input is not valid.
export function parse(input: string): Func {
  const tokens = tokenize(input);
  let tokenIndex = 0;

  const peekToken = () => tokens[tokenIndex];
  const takeToken = () => tokens[tokenIndex++];

  const expectToken = (expected: string) => {
    if (takeToken() !== expected) {
      throw new Error(`Expected "${expected}"`);
    }
  };

  function sum(): Func {
    let sumSoFar = prod();

    while (peekToken() === '+' || peekToken() === '-') {
      const op = takeToken();
      const left = sumSoFar;
      const right = prod();
      sumSoFar = op === '+' ? (x) => left(x) + right(x) : (x) => left(x) - right(x);
    }

    return sumSoFar;
  }

  function prod(): Func {
    let prodSoFar = unary();

    while (peekToken() === '*' || peekToken() === '/') {
      const op = takeToken();
      const left = prodSoFar;
      const right = unary();
      prodSoFar = op === '*' ? (x) => left(x) * right(x) : (x) => left(x) / right(x);
    }

    return prodSoFar;
  }

  function unary(): Func {
    if (peekToken() === '-') {
      takeToken();
      const operand = unary();
      return (x) => -operand(x);
    }

    if (peekToken() === '+') {
      takeToken();
      return unary();
    }

    return power();
  }

  function power(): Func {
    const base = postfix();

    if (peekToken() === '^') {
      takeToken();
      const exponent = unary();
      return (x) => base(x) ** exponent(x);
    }

    return base;
  }

  function postfix(): Func {
    let withFactorials = primary();

    while (peekToken() === '!') {
      takeToken();
      const factorialOperand = withFactorials;
      withFactorials = (x) => factorial(factorialOperand(x));
    }

    return withFactorials;
  }

  function primary(): Func {
    const token = takeToken();

    if (token === undefined) {
      throw new Error('Unexpected end of expression');
    }

    if (/^[\d.]/.test(token)) {
      const value = Number(token);

      if (isNaN(value)) {
        throw new Error(`Invalid number "${token}"`);
      }

      return () => value;
    }

    if (token === 'x') {
      return (x) => x;
    }

    if (Object.hasOwn(CONSTANTS, token)) {
      const value = CONSTANTS[token];
      return () => value;
    }

    if (Object.hasOwn(FUNCTIONS, token)) {
      const mathFunction = FUNCTIONS[token];
      expectToken('(');
      const argument = sum();
      expectToken(')');
      return (x) => mathFunction(argument(x));
    }

    if (token === '(') {
      const parenthesized = sum();
      expectToken(')');
      return parenthesized;
    }

    throw new Error(`Unexpected "${token}"`);
  }

  const expression = sum();

  if (tokenIndex < tokens.length) {
    throw new Error(`Unexpected "${peekToken()}"`);
  }

  return expression;
}

export function tryParse(input: string): Func | null {
  try {
    return parse(input);
  } catch {
    return null;
  }
}
