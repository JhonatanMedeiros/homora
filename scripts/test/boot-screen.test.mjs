import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../..');

// The first screen is drawn before any stylesheet of the app, so it repeats three shared colours.
test('the boot screen in index.html uses the shared colours', async () => {
  const [html, tokens] = await Promise.all([
    readFile(join(root, 'apps/frontend/index.html'), 'utf8'),
    readFile(join(root, 'packages/design-tokens/tokens.json'), 'utf8').then(JSON.parse),
  ]);
  for (const theme of [tokens.light, tokens.dark])
    for (const role of ['background', 'ink', 'ember']) assert.ok(html.includes(theme[role]), role);
});
