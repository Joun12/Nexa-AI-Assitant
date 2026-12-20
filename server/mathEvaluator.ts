/**
 * Deterministic recursive-descent mathematical expression evaluator.
 * Supports +, -, *, /, %, ^, parentheses, unary signs, constants (pi, e),
 * and safe math functions without using eval() or new Function().
 */

type TokenType = 'number' | 'op' | 'paren' | 'ident' | 'comma';

interface Token {
  type: TokenType;
  value: string;
}

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
};

const FUNCTIONS: Record<string, (...args: number[]) => number> = {
  sqrt: (x) => Math.sqrt(x),
  abs: (x) => Math.abs(x),
  round: (x, p = 0) => {
    const factor = Math.pow(10, p);
    return Math.round(x * factor) / factor;
  },
  floor: (x) => Math.floor(x),
  ceil: (x) => Math.ceil(x),
  sin: (x) => Math.sin(x),
  cos: (x) => Math.cos(x),
  tan: (x) => Math.tan(x),
  log: (x) => Math.log10(x),
  ln: (x) => Math.log(x),
  pow: (a, b) => Math.pow(a, b),
  min: (...args) => Math.min(...args),
  max: (...args) => Math.max(...args),
};

function tokenize(raw: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const cleaned = raw
    .replaceAll('×', '*')
    .replaceAll('÷', '/')
    .replaceAll('−', '-')
    .replace(/,/g, '');

  while (i < cleaned.length) {
    const ch = cleaned[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let num = '';
      let dots = 0;
      while (i < cleaned.length && /[0-9.]/.test(cleaned[i])) {
        if (cleaned[i] === '.') dots++;
        if (dots > 1) throw new Error('Invalid number format');
        num += cleaned[i++];
      }
      tokens.push({ type: 'number', value: num });
      continue;
    }
    if (/[+\-*/%^]/.test(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    if (ch === '(' || ch === ')') {
      tokens.push({ type: 'paren', value: ch });
      i++;
      continue;
    }
    if (ch === ';') {
      tokens.push({ type: 'comma', value: ',' });
      i++;
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let id = '';
      while (i < cleaned.length && /[a-zA-Z0-9_]/.test(cleaned[i])) {
        id += cleaned[i++];
      }
      tokens.push({ type: 'ident', value: id.toLowerCase() });
      continue;
    }
    throw new Error(`Unsupported character "${ch}" in expression`);
  }

  return tokens;
}

export function evaluateExpression(expression: string): {
  expression: string;
  result: number;
  formatted: string;
} {
  if (!expression || typeof expression !== 'string') {
    throw new Error('Expression must be a non-empty string');
  }
  if (expression.length > 240) {
    throw new Error('Expression is too long');
  }

  const tokens = tokenize(expression);
  if (tokens.length === 0) {
    throw new Error('Empty expression');
  }

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseExpression(): number {
    let left = parseTerm();
    while (peek()?.type === 'op' && (peek()!.value === '+' || peek()!.value === '-')) {
      const op = consume().value;
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parsePower();
    while (
      peek()?.type === 'op' &&
      (peek()!.value === '*' || peek()!.value === '/' || peek()!.value === '%')
    ) {
      const op = consume().value;
      const right = parsePower();
      if (op === '*') left *= right;
      else if (op === '/') {
        if (right === 0) throw new Error('Division by zero');
        left /= right;
      } else {
        if (right === 0) throw new Error('Modulo by zero');
        left %= right;
      }
    }
    return left;
  }

  function parsePower(): number {
    const base = parseUnary();
    if (peek()?.type === 'op' && peek()!.value === '^') {
      consume();
      const exponent = parsePower();
      return Math.pow(base, exponent);
    }
    return base;
  }

  function parseUnary(): number {
    if (peek()?.type === 'op' && peek()!.value === '-') {
      consume();
      return -parseUnary();
    }
    if (peek()?.type === 'op' && peek()!.value === '+') {
      consume();
      return parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    const tok = peek();
    if (!tok) throw new Error('Unexpected end of expression');

    if (tok.type === 'number') {
      consume();
      const val = Number(tok.value);
      if (!Number.isFinite(val)) throw new Error('Invalid numeric literal');
      return val;
    }

    if (tok.type === 'ident') {
      consume();
      if (peek()?.type === 'paren' && peek()!.value === '(') {
        const fn = FUNCTIONS[tok.value];
        if (!fn) throw new Error(`Unknown function "${tok.value}"`);
        consume(); // '('
        const args: number[] = [];
        if (!(peek()?.type === 'paren' && peek()!.value === ')')) {
          args.push(parseExpression());
          while (peek()?.type === 'comma') {
            consume();
            args.push(parseExpression());
          }
        }
        if (peek()?.type !== 'paren' || peek()!.value !== ')') {
          throw new Error('Missing closing parenthesis');
        }
        consume(); // ')'
        return fn(...args);
      }
      if (tok.value in CONSTANTS) {
        return CONSTANTS[tok.value];
      }
      throw new Error(`Unknown identifier "${tok.value}"`);
    }

    if (tok.type === 'paren' && tok.value === '(') {
      consume();
      const val = parseExpression();
      if (peek()?.type !== 'paren' || peek()!.value !== ')') {
        throw new Error('Missing closing parenthesis');
      }
      consume();
      return val;
    }

    throw new Error(`Unexpected token "${tok.value}"`);
  }

  const result = parseExpression();
  if (pos !== tokens.length) {
    throw new Error(`Unexpected token "${tokens[pos].value}"`);
  }
  if (!Number.isFinite(result)) {
    throw new Error('Expression evaluated to a non-finite number');
  }

  const formatted = Number.isInteger(result)
    ? result.toLocaleString('en-US')
    : Number(result.toPrecision(12)).toLocaleString('en-US', {
        maximumFractionDigits: 8,
      });

  return { expression, result, formatted };
}
