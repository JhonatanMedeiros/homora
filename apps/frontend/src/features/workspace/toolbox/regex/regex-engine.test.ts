import { expect, it } from 'vitest';
import { matchRegex } from './regex-engine';
import { REGEX_MAX_PATTERN } from './regex-limits';

function run(
  pattern: string,
  flags: string,
  text: string,
  replacement: string,
  override?: Parameters<typeof matchRegex>[1],
) {
  return matchRegex({ pattern, flags, text, replacement, deadline: Date.now() + 5_000 }, override);
}

it('follows JavaScript replacement and reports groups', () => {
  const cases = [
    ['ab', '(a)(b)', 'g', '$1-$2'],
    ['ab', '(a)', 'g', '[$&]'],
    ['100', '(\\d)', 'g', '$$'],
    ['ab', '(?<x>a)', 'g', '$<x>!'],
    ['12', '(1)(2)', '', '$2$1'],
    ['12', '(\\d)', 'g', '$10'],
    ['ab', 'a', 'g', "$'"],
    ['ba', 'a', 'g', '$`'],
    ['ac', '(a)(b)?(c)', '', '$1[$2]$3'],
    ['a', 'a', 'g', 'alert(1)'],
  ] as const;
  for (const [text, pattern, flags, replacement] of cases) {
    const result = run(pattern, flags, text, replacement);
    if (!result.ok) throw new Error(result.error);
    expect(result.preview, replacement).toBe(text.replace(new RegExp(pattern, flags), replacement));
  }
  const ports = run('(?<port>\\d+)', 'g', 'port 8080 and port 443', '[$<port>]');
  if (!ports.ok) throw new Error(ports.error);
  expect(ports.count).toBe(2);
  expect(ports.preview).toBe('port [8080] and port [443]');
  expect(ports.matches[0]?.named).toEqual([{ name: 'port', value: '8080' }]);
  expect(ports.matches[0]?.groups).toEqual([{ index: 1, value: '8080', start: null, end: null }]);
  const indexed = run('(\\d+)', 'd', 'a12', '');
  if (!indexed.ok) throw new Error(indexed.error);
  expect(indexed.matches[0]?.groups[0]).toMatchObject({ value: '12', start: 1, end: 3 });
  const first = run('a', '', 'aaa', '[$&]');
  if (!first.ok) throw new Error(first.error);
  expect(first.count).toBe(1);
  expect(first.preview).toBe('[a]aa');
  expect(run('z', 'g', 'ab', 'x')).toMatchObject({ ok: true, count: 0, preview: 'ab' });
});

it('advances through empty matches, including Unicode code points', () => {
  const emoji = run('', 'gu', '\u{1F600}b', '|');
  if (!emoji.ok) throw new Error(emoji.error);
  expect(emoji.matches.map((match) => match.start)).toEqual([0, 2, 3]);
  expect(emoji.truncatedMatches).toBe(false);
  expect(emoji.preview).toBe('|\u{1F600}|b|');
  const units = run('', 'g', '\u{1F600}b', '|');
  if (!units.ok) throw new Error(units.error);
  expect(units.matches).toHaveLength(4);
  const letters = run('\\p{L}+', 'u', 'café 1', '[$&]');
  if (!letters.ok) throw new Error(letters.error);
  expect(letters.preview).toBe('[café] 1');
  const sets = run('[[0-9]--[5]]', 'gv', '15', '[$&]');
  if (!sets.ok) throw new Error(sets.error);
  expect(sets.preview).toBe('[1]5');
});

it('rejects bad patterns and flags and enforces caps', () => {
  expect(run('(', '', 'a', '')).toMatchObject({ ok: false, error: 'pattern' });
  expect(run('a', 'z', 'a', '')).toMatchObject({ ok: false, error: 'flags' });
  expect(run('a', 'gg', 'a', '')).toMatchObject({ ok: false, error: 'flags' });
  expect(run('a', 'uv', 'a', '')).toMatchObject({ ok: false, error: 'flags' });
  expect(run('a'.repeat(REGEX_MAX_PATTERN + 1), '', 'a', '')).toMatchObject({
    ok: false,
    error: 'pattern-size',
  });
  expect(run('a', '', 'abcd', '', { text: 3 })).toMatchObject({ ok: false, error: 'text-size' });
  expect(run('a', 'g', 'aaaa', '', { matches: 2 })).toMatchObject({
    ok: true,
    count: 2,
    truncatedMatches: true,
    preview: 'aa',
  });
  expect(run('a', '', 'ab', 'XXX', { output: 2 })).toMatchObject({
    ok: true,
    truncatedPreview: true,
    preview: 'XX',
  });
  expect(
    matchRegex({ pattern: 'a', flags: 'g', text: 'a', replacement: '', deadline: 0 }),
  ).toMatchObject({ ok: false, error: 'timeout' });
});
