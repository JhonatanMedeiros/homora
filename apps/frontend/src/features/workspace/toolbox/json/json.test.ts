import { expect, it } from 'vitest';
import { formatJson, JSON_MAX_DEPTH } from './json';

it('indents and compacts while keeping order, literals and duplicate keys', () => {
  const source = '{"b":1,"a":"\\u0041","n":9007199254740993,"a":2}';
  const pretty = formatJson(source, 'pretty');
  if (!pretty.ok) throw new Error(pretty.error);
  expect(pretty.text).toBe(
    '{\n  "b": 1,\n  "a": "\\u0041",\n  "n": 9007199254740993,\n  "a": 2\n}',
  );
  expect(pretty.duplicates).toEqual([{ key: 'a', line: 1, column: 42 }]);
  const compact = formatJson(pretty.text, 'compact');
  if (!compact.ok) throw new Error(compact.error);
  expect(compact.text).toBe(source);
  expect(formatJson('"ok"', 'compact')).toMatchObject({ ok: true, text: '"ok"' });
  expect(formatJson('[]', 'pretty')).toMatchObject({ ok: true, text: '[]' });
  expect(formatJson('true', 'compact')).toMatchObject({ ok: true, text: 'true' });
});

it('points at syntax errors and refuses a document that is too deep', () => {
  expect(formatJson('', 'pretty')).toMatchObject({ ok: false, error: 'empty' });
  expect(formatJson('{', 'pretty')).toMatchObject({ ok: false, error: 'syntax', line: 1 });
  expect(formatJson('{"a":1,}', 'pretty')).toMatchObject({ ok: false, error: 'syntax' });
  expect(formatJson('01', 'pretty')).toMatchObject({ ok: false, error: 'syntax' });
  expect(formatJson('{"a":1} {"b":2}', 'pretty')).toMatchObject({ ok: false, error: 'syntax' });
  const nested = `${'['.repeat(JSON_MAX_DEPTH + 1)}${']'.repeat(JSON_MAX_DEPTH + 1)}`;
  expect(formatJson(nested, 'compact')).toMatchObject({ ok: false, error: 'depth' });
});
