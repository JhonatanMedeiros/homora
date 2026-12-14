import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { test } from 'node:test';

const repo = resolve(import.meta.dirname, '../..');
// packages/ui mirrors upstream shadcn and is not product code.
const roots = [
  'apps/frontend/src',
  'apps/playground/src',
  'packages/widgets/src',
  'packages/integrations/src',
];
const utilities =
  'bg|text|border|ring|fill|stroke|from|via|to|outline|shadow|accent|decoration|divide';
const palette =
  'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';
const forbidden = [
  {
    rule: 'use a semantic token instead of a palette color',
    pattern: new RegExp(`(?<![\\w-])(?:${utilities})-(?:${palette})-\\d{2,3}(?!\\d)`, 'g'),
  },
  {
    rule: 'use flex or grid with gap instead of space utilities',
    pattern: /(?<![\w-])-?space-[xy]-(?:\d|\[|px|reverse)[^\s'"`]*/g,
  },
];
const violations = (source) =>
  forbidden.flatMap(({ rule, pattern }) =>
    [...source.matchAll(pattern)].map(([match]) => `${match}: ${rule}`),
  );

test('the design token check recognizes what it forbids', () => {
  assert.equal(violations(`'bg-amber-500 dark:text-red-400/80'`).length, 2);
  assert.equal(violations(`"space-y-4 -space-x-2"`).length, 2);
  assert.deepEqual(violations(`'bg-warning text-muted-foreground gap-2 whitespace-nowrap'`), []);
});

test('product code styles with semantic tokens', () => {
  const found = roots.flatMap((root) =>
    readdirSync(join(repo, root), { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && /(?<!\.test)\.(?:tsx?|css)$/.test(entry.name))
      .map((entry) => join(entry.parentPath, entry.name))
      .flatMap((file) =>
        violations(readFileSync(file, 'utf8')).map(
          (violation) => `${relative(repo, file)}: ${violation}`,
        ),
      ),
  );
  assert.deepEqual(found, []);
});
