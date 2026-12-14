import { expect, it } from 'vitest';
import {
  formatYaml,
  readYamlDocuments,
  YAML_MAX_ALIASES,
  YAML_MAX_CHARS,
  YAML_MAX_DEPTH,
  YAML_MAX_DOCUMENTS,
} from './bounded-yaml';

function wrapped(levels: number): string {
  let text = 'v: 1\n';
  for (let index = 0; index < levels; index += 1) {
    const indented = text
      .split('\n')
      .filter((line) => line.length > 0)
      .map((line) => `  ${line}`)
      .join('\n');
    text = `k:\n${indented}\n`;
  }
  return text;
}

function aliases(count: number): string {
  const lines = ['a: &a 1'];
  for (let index = 0; index < count; index += 1) lines.push(`k${index}: *a`);
  return `${lines.join('\n')}\n`;
}

it('keeps comments, quotes, block text, anchors and exact integers', () => {
  const formatted = formatYaml(
    '# keep me\nname: "web"\ncount: \'9007199254740993\'\nnote: |\n  hello\n  there\n',
  );
  if (!formatted.ok) throw new Error(formatted.error);
  expect(formatted.text).toBe(
    '# keep me\nname: "web"\ncount: \'9007199254740993\'\nnote: |\n  hello\n  there\n',
  );
  const integer = formatYaml('n: 9007199254740993\nq: "01"\nok: true\n');
  if (!integer.ok) throw new Error(integer.error);
  expect(integer.text).toContain('9007199254740993');
  expect(integer.text).not.toContain('9007199254740992');
  expect(integer.text).toContain('"01"');
  expect(integer.text).toContain('ok: true');
  const anchored = formatYaml('item: &id\n  name: web\nother: *id\n');
  if (!anchored.ok) throw new Error(anchored.error);
  expect(anchored.text).toContain('&id');
  expect(anchored.text).toContain('*id');
  expect(anchored.text.match(/name: web/gu)?.length).toBe(1);
  const merged = formatYaml('base: &b\n  a: 1\nchild:\n  <<: *b\n  b: 2\n');
  if (!merged.ok) throw new Error(merged.error);
  expect(merged.text).toContain('<<: *b');
  expect(merged.text.match(/a: 1/gu)?.length).toBe(1);
  const cycle = formatYaml('a: &a [*a]\n');
  if (!cycle.ok) throw new Error(cycle.error);
  expect(cycle.text).toBe('a: &a [ *a ]\n');
});

it('keeps document separators and reports tags without executing them', () => {
  const documents = formatYaml('---\na: 1\n---\nb: 2\n');
  if (!documents.ok) throw new Error(documents.error);
  expect(documents.text).toContain('---\na: 1\n');
  expect(documents.text).toContain('---\nb: 2\n');
  const tagged = formatYaml('marker: !custom value\n');
  if (!tagged.ok) throw new Error(tagged.error);
  expect(tagged.text).toContain('!custom value');
  expect(tagged.warnings).toEqual([{ id: 0, line: 1, column: 9 }]);
  const binary = formatYaml('b: !!binary aGVsbG8=\n');
  if (!binary.ok) throw new Error(binary.error);
  expect(binary.text).toContain('!!binary aGVsbG8=');
  expect(binary.text).not.toContain('hello');
  expect(binary.warnings).toEqual([{ id: 0, line: 1, column: 4 }]);
});

it('reports indentation, duplicate keys and resource limits', () => {
  expect(formatYaml('')).toMatchObject({ ok: false, error: 'empty' });
  expect(formatYaml(' \n')).toMatchObject({ ok: false, error: 'empty' });
  expect(formatYaml('a:\n\tb: 1\n')).toMatchObject({
    ok: false,
    error: 'syntax',
    line: 2,
    column: 1,
  });
  expect(formatYaml('a: 1\na: 2\n')).toMatchObject({
    ok: false,
    error: 'syntax',
    line: 2,
    column: 1,
  });
  expect(formatYaml('a: 1\n---\nb: 1\nb: 2\n')).toMatchObject({
    ok: false,
    error: 'syntax',
    line: 4,
    column: 1,
  });
  expect(formatYaml('x'.repeat(YAML_MAX_CHARS + 1))).toMatchObject({ ok: false, error: 'size' });
  expect(formatYaml(wrapped(YAML_MAX_DEPTH))).toMatchObject({ ok: false, error: 'depth' });
  expect(formatYaml(wrapped(YAML_MAX_DEPTH - 1)).ok).toBe(true);
  expect(formatYaml(aliases(YAML_MAX_ALIASES + 1))).toMatchObject({
    ok: false,
    error: 'aliases',
  });
  const within = formatYaml(aliases(YAML_MAX_ALIASES));
  if (!within.ok) throw new Error(within.error);
  expect(within.text.match(/\*a/gu)?.length).toBe(YAML_MAX_ALIASES);
  const manyDocuments = Array.from({ length: YAML_MAX_DOCUMENTS + 1 }, () => 'n: 1').join(
    '\n---\n',
  );
  expect(formatYaml(manyDocuments)).toMatchObject({ ok: false, error: 'documents' });
  expect(readYamlDocuments('a: 1\nb: 2\n', { nodes: 4 })).toMatchObject({
    ok: false,
    error: 'nodes',
  });
  expect(readYamlDocuments('a: 1\n', { nodes: 4 }).ok).toBe(true);
});
