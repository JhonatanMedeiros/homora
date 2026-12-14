import {
  REGEX_MAX_MATCHES,
  REGEX_MAX_OUTPUT,
  REGEX_MAX_PATTERN,
  REGEX_MAX_REPLACEMENT,
  REGEX_MAX_TEXT,
} from './regex-limits';

const EXCERPT = 80;

const FLAGS = new Set(['d', 'g', 'i', 'm', 's', 'u', 'v', 'y']);

export type RegexGroup = {
  index: number;
  value: string | null;
  start: number | null;
  end: number | null;
};

export type RegexNamed = { name: string; value: string | null };

export type RegexMatchView = {
  start: number;
  end: number;
  excerpt: string;
  empty: boolean;
  groups: readonly RegexGroup[];
  named: readonly RegexNamed[];
};

export type RegexSuccess = {
  ok: true;
  matches: readonly RegexMatchView[];
  count: number;
  truncatedMatches: boolean;
  preview: string;
  truncatedPreview: boolean;
};

export type RegexFailure = {
  ok: false;
  error: 'pattern' | 'flags' | 'pattern-size' | 'text-size' | 'replacement-size' | 'timeout';
};

export type RegexEngineResult = RegexSuccess | RegexFailure;

type RegexLimits = {
  pattern: number;
  text: number;
  replacement: number;
  matches: number;
  output: number;
};

type Found = { match: RegExpExecArray };

function limitsOf(override?: Partial<RegexLimits>): RegexLimits {
  return {
    pattern: Math.min(override?.pattern ?? REGEX_MAX_PATTERN, REGEX_MAX_PATTERN),
    text: Math.min(override?.text ?? REGEX_MAX_TEXT, REGEX_MAX_TEXT),
    replacement: Math.min(override?.replacement ?? REGEX_MAX_REPLACEMENT, REGEX_MAX_REPLACEMENT),
    matches: Math.min(override?.matches ?? REGEX_MAX_MATCHES, REGEX_MAX_MATCHES),
    output: Math.min(override?.output ?? REGEX_MAX_OUTPUT, REGEX_MAX_OUTPUT),
  };
}

function flagsAreValid(flags: string): boolean {
  const seen = new Set<string>();
  for (const flag of flags) {
    if (!FLAGS.has(flag) || seen.has(flag)) return false;
    seen.add(flag);
  }
  return !(seen.has('u') && seen.has('v'));
}

function advance(text: string, index: number, unicode: boolean): number {
  if (!unicode) return index + 1;
  const code = text.codePointAt(index) ?? 0;
  return index + (code > 0xffff ? 2 : 1);
}

function excerpt(value: string): string {
  return value.length > EXCERPT ? `${value.slice(0, EXCERPT)}…` : value;
}

/**
 * JavaScript's replacement string, never a function. Compared in tests with `String.replace`
 * for the cases the engine is allowed to finish.
 */
function substitute(text: string, match: RegExpExecArray, replacement: string): string {
  let out = '';
  for (let index = 0; index < replacement.length; index += 1) {
    const char = replacement[index];
    if (char !== '$' || index + 1 >= replacement.length) {
      out += char ?? '';
      continue;
    }
    const next = replacement[index + 1] ?? '';
    if (next === '$') {
      out += '$';
      index += 1;
      continue;
    }
    if (next === '&') {
      out += match[0];
      index += 1;
      continue;
    }
    if (next === '`') {
      out += text.slice(0, match.index);
      index += 1;
      continue;
    }
    if (next === "'") {
      out += text.slice(match.index + match[0].length);
      index += 1;
      continue;
    }
    if (next === '<') {
      const end = replacement.indexOf('>', index + 2);
      const name = end === -1 ? '' : replacement.slice(index + 2, end);
      if (end !== -1 && match.groups && Object.hasOwn(match.groups, name)) {
        out += match.groups[name] ?? '';
        index = end;
        continue;
      }
      out += '$';
      continue;
    }
    if (next >= '0' && next <= '9') {
      const second = replacement[index + 2] ?? '';
      let taken = 1;
      let group = Number(next);
      if (second >= '0' && second <= '9') {
        const two = group * 10 + Number(second);
        if (two > 0 && two < match.length) {
          group = two;
          taken = 2;
        }
      }
      if (group > 0 && group < match.length) {
        out += match[group] ?? '';
        index += taken;
        continue;
      }
    }
    out += '$';
  }
  return out;
}

function viewOf(match: RegExpExecArray): RegexMatchView {
  const indices = (
    match as RegExpExecArray & {
      indices?: ([number, number] | undefined)[] & {
        groups?: Record<string, [number, number] | undefined>;
      };
    }
  ).indices;
  const groups: RegexGroup[] = [];
  for (let index = 1; index < match.length; index += 1) {
    const value = match[index];
    const range = indices?.[index];
    groups.push({
      index,
      value: value === undefined ? null : excerpt(value),
      start: range ? range[0] : null,
      end: range ? range[1] : null,
    });
  }
  const named: RegexNamed[] = [];
  for (const name of Object.keys(match.groups ?? {})) {
    const value = match.groups?.[name];
    named.push({ name: name.slice(0, 40), value: value === undefined ? null : excerpt(value) });
  }
  return {
    start: match.index,
    end: match.index + match[0].length,
    excerpt: excerpt(match[0]),
    empty: match[0].length === 0,
    groups,
    named,
  };
}

function previewOf(
  text: string,
  found: readonly Found[],
  replacement: string,
  maxOutput: number,
): { preview: string; truncated: boolean } {
  let out = '';
  let cursor = 0;
  const push = (piece: string): boolean => {
    if (out.length + piece.length > maxOutput) {
      out += piece.slice(0, maxOutput - out.length);
      return true;
    }
    out += piece;
    return false;
  };
  for (const item of found) {
    const match = item.match;
    if (push(text.slice(cursor, match.index))) return { preview: out, truncated: true };
    if (push(substitute(text, match, replacement))) return { preview: out, truncated: true };
    cursor = match.index + match[0].length;
  }
  if (push(text.slice(cursor))) return { preview: out, truncated: true };
  return { preview: out, truncated: false };
}

/**
 * Find matches and build a replacement preview. This runs in the regex worker, not on the page
 * thread. A deadline in the past returns before `RegExp.exec`.
 */
export function matchRegex(
  input: {
    pattern: string;
    flags: string;
    text: string;
    replacement: string;
    deadline: number;
  },
  override?: Partial<RegexLimits>,
): RegexEngineResult {
  const limits = limitsOf(override);
  if (input.pattern.length > limits.pattern) return { ok: false, error: 'pattern-size' };
  if (!flagsAreValid(input.flags)) return { ok: false, error: 'flags' };
  if (input.text.length > limits.text) return { ok: false, error: 'text-size' };
  if (input.replacement.length > limits.replacement)
    return { ok: false, error: 'replacement-size' };
  if (Date.now() > input.deadline) return { ok: false, error: 'timeout' };
  let regex: RegExp;
  try {
    regex = new RegExp(input.pattern, input.flags);
  } catch {
    return { ok: false, error: 'pattern' };
  }
  const repeated = input.flags.includes('g');
  const unicode = input.flags.includes('u') || input.flags.includes('v');
  const found: Found[] = [];
  let truncatedMatches = false;
  let index = 0;
  while (index <= input.text.length) {
    if (Date.now() > input.deadline) return { ok: false, error: 'timeout' };
    regex.lastIndex = index;
    const match = regex.exec(input.text);
    if (!match) break;
    if (found.length >= limits.matches) {
      truncatedMatches = true;
      break;
    }
    found.push({ match });
    const next =
      match[0].length === 0
        ? advance(input.text, match.index, unicode)
        : match.index + match[0].length;
    if (!repeated || next <= index) break;
    index = next;
  }
  const preview = previewOf(input.text, found, input.replacement, limits.output);
  return {
    ok: true,
    matches: found.map((item) => viewOf(item.match)),
    count: found.length,
    truncatedMatches,
    preview: preview.preview,
    truncatedPreview: preview.truncated,
  };
}
