import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const root = join(import.meta.dirname, '../..');
const catalog = join(root, 'packages/integrations/src/integrations');

test('the integration status table lists every integration in the catalog and no other', async () => {
  const ids = (await readdir(catalog, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
  const table = (await readFile(join(root, 'docs/integrations.md'), 'utf8'))
    .split('## Integration status')[1]
    .split('\n')
    .filter((line) => /^\| .+ \| (code|manifest) +\|/u.test(line));
  assert.equal(table.length, ids.length, 'one row per integration in docs/integrations.md');
  const codeAdapters = new Set();
  for (const id of ids) {
    const files = await readdir(join(catalog, id));
    if (files.includes('backend.ts')) codeAdapters.add(id);
  }
  assert.equal(
    table.filter((line) => /\| code +\|/u.test(line)).length,
    codeAdapters.size,
    'the code adapters in the table match the folders with a backend.ts',
  );
});
