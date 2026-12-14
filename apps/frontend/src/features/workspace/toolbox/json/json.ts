/** Characters accepted in one document, and the same cap used before a file is read. */
export const JSON_MAX_CHARS = 1_000_000;
export const JSON_MAX_DEPTH = 64;
export const JSON_MAX_NODES = 100_000;

export type JsonMode = 'pretty' | 'compact';
export type JsonDuplicate = { key: string; line: number; column: number };
export type JsonFailureCode = 'empty' | 'size' | 'syntax' | 'depth' | 'nodes';

export type JsonResult =
  | { ok: true; text: string; duplicates: JsonDuplicate[] }
  | { ok: false; error: JsonFailureCode; line?: number; column?: number };

type Node =
  | { kind: 'raw'; raw: string }
  | { kind: 'array'; items: Node[] }
  | { kind: 'object'; entries: { raw: string; value: Node }[] };

class ParseFailure extends Error {
  readonly error: 'syntax' | 'depth' | 'nodes';
  readonly line: number;
  readonly column: number;

  constructor(error: 'syntax' | 'depth' | 'nodes', line: number, column: number) {
    super(error);
    this.error = error;
    this.line = line;
    this.column = column;
  }
}

/**
 * Indent or compact JSON without parsing it through `JSON.parse`. Number and string lexemes stay
 * as written, and duplicate keys are kept and reported instead of collapsed.
 */
export function formatJson(input: string, mode: JsonMode): JsonResult {
  const text = input.replace(/^\uFEFF/u, '');
  if (text.trim().length === 0) return { ok: false, error: 'empty' };
  if (text.length > JSON_MAX_CHARS) return { ok: false, error: 'size' };
  try {
    const parser = new Parser(text);
    const value = parser.parseValue(0);
    parser.end();
    const duplicates = parser.duplicates;
    return { ok: true, text: printValue(value, mode, 0), duplicates };
  } catch (error) {
    if (error instanceof ParseFailure)
      return { ok: false, error: error.error, line: error.line, column: error.column };
    throw error;
  }
}

class Parser {
  private index = 0;
  private line = 1;
  private column = 1;
  private nodes = 0;
  readonly duplicates: JsonDuplicate[] = [];
  private readonly text: string;

  constructor(text: string) {
    this.text = text;
  }

  end() {
    this.skip();
    if (!this.done) this.fail('syntax');
  }

  get done(): boolean {
    return this.index >= this.text.length;
  }

  parseValue(depth: number): Node {
    this.skip();
    if (depth >= JSON_MAX_DEPTH) this.fail('depth');
    this.takeNode();
    const char = this.peek();
    if (char === '{') return this.parseObject(depth);
    if (char === '[') return this.parseArray(depth);
    if (char === '"') return { kind: 'raw', raw: this.parseString().raw };
    if (char === 't') return { kind: 'raw', raw: this.keyword('true') };
    if (char === 'f') return { kind: 'raw', raw: this.keyword('false') };
    if (char === 'n') return { kind: 'raw', raw: this.keyword('null') };
    if (char === '-' || (char >= '0' && char <= '9'))
      return { kind: 'raw', raw: this.parseNumber() };
    this.fail('syntax');
  }

  fail(error: 'syntax' | 'depth' | 'nodes'): never {
    throw new ParseFailure(error, this.line, this.column);
  }

  private parseObject(depth: number): Node {
    this.expect('{');
    const entries: { raw: string; value: Node }[] = [];
    const seen = new Set<string>();
    this.skip();
    if (this.peek() === '}') {
      this.expect('}');
      return { kind: 'object', entries };
    }
    for (;;) {
      this.skip();
      if (this.peek() !== '"') this.fail('syntax');
      const key = this.parseString();
      this.skip();
      this.expect(':');
      const value = this.parseValue(depth + 1);
      if (seen.has(key.decoded))
        this.duplicates.push({ key: clip(key.decoded), line: key.line, column: key.column });
      seen.add(key.decoded);
      entries.push({ raw: key.raw, value });
      this.skip();
      if (this.peek() === ',') {
        this.expect(',');
        continue;
      }
      this.expect('}');
      return { kind: 'object', entries };
    }
  }

  private parseArray(depth: number): Node {
    this.expect('[');
    const items: Node[] = [];
    this.skip();
    if (this.peek() === ']') {
      this.expect(']');
      return { kind: 'array', items };
    }
    for (;;) {
      items.push(this.parseValue(depth + 1));
      this.skip();
      if (this.peek() === ',') {
        this.expect(',');
        continue;
      }
      this.expect(']');
      return { kind: 'array', items };
    }
  }

  private parseString(): { raw: string; decoded: string; line: number; column: number } {
    const line = this.line;
    const column = this.column;
    const start = this.index;
    this.expect('"');
    let decoded = '';
    while (!this.done) {
      const char = this.next();
      if (char === '"') return { raw: this.text.slice(start, this.index), decoded, line, column };
      if (char === '\\') {
        const escaped = this.next();
        const simple: Record<string, string> = {
          '"': '"',
          '\\': '\\',
          '/': '/',
          b: '\b',
          f: '\f',
          n: '\n',
          r: '\r',
          t: '\t',
        };
        if (escaped in simple) {
          decoded += simple[escaped] ?? '';
          continue;
        }
        if (escaped !== 'u') this.fail('syntax');
        let hex = '';
        for (let count = 0; count < 4; count += 1) {
          const digit = this.next();
          if (!/[\da-f]/iu.test(digit)) this.fail('syntax');
          hex += digit;
        }
        decoded += String.fromCodePoint(Number.parseInt(hex, 16));
        continue;
      }
      if (char < ' ') this.fail('syntax');
      decoded += char;
    }
    this.fail('syntax');
  }

  private parseNumber(): string {
    const start = this.index;
    if (this.peek() === '-') this.next();
    if (this.peek() === '0') this.next();
    else if (this.peek() >= '1' && this.peek() <= '9')
      while (this.peek() >= '0' && this.peek() <= '9') this.next();
    else this.fail('syntax');
    if (this.peek() === '.') {
      this.next();
      if (this.peek() < '0' || this.peek() > '9') this.fail('syntax');
      while (this.peek() >= '0' && this.peek() <= '9') this.next();
    }
    if (this.peek() === 'e' || this.peek() === 'E') {
      this.next();
      if (this.peek() === '+' || this.peek() === '-') this.next();
      if (this.peek() < '0' || this.peek() > '9') this.fail('syntax');
      while (this.peek() >= '0' && this.peek() <= '9') this.next();
    }
    const raw = this.text.slice(start, this.index);
    if (/^-?0\d/u.test(raw)) this.fail('syntax');
    return raw;
  }

  private keyword(word: string): string {
    for (const char of word) {
      if (this.peek() !== char) this.fail('syntax');
      this.next();
    }
    return word;
  }

  private expect(char: string) {
    if (this.peek() !== char) this.fail('syntax');
    this.next();
  }

  private skip() {
    while (
      this.peek() === ' ' ||
      this.peek() === '\t' ||
      this.peek() === '\n' ||
      this.peek() === '\r'
    )
      this.next();
  }

  private peek(): string {
    return this.text[this.index] ?? '';
  }

  private next(): string {
    const char = this.text[this.index] ?? '';
    if (!char) this.fail('syntax');
    this.index += 1;
    if (char === '\n') {
      this.line += 1;
      this.column = 1;
    } else this.column += 1;
    return char;
  }

  private takeNode() {
    this.nodes += 1;
    if (this.nodes > JSON_MAX_NODES) this.fail('nodes');
  }
}

function printValue(node: Node, mode: JsonMode, depth: number): string {
  if (node.kind === 'raw') return node.raw;
  const pretty = mode === 'pretty';
  const pad = (level: number) => (pretty ? `\n${'  '.repeat(level)}` : '');
  if (node.kind === 'array') {
    if (node.items.length === 0) return '[]';
    const items = node.items.map((item) => `${pad(depth + 1)}${printValue(item, mode, depth + 1)}`);
    return `[${items.join(',')}${pad(depth)}]`;
  }
  if (node.entries.length === 0) return '{}';
  const entries = node.entries.map(
    (entry) =>
      `${pad(depth + 1)}${entry.raw}:${pretty ? ' ' : ''}${printValue(entry.value, mode, depth + 1)}`,
  );
  return `{${entries.join(',')}${pad(depth)}}`;
}

function clip(key: string): string {
  return key.length > 80 ? `${key.slice(0, 80)}…` : key;
}
