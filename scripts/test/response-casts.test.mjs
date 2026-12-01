import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test } from 'node:test';

const root = join(import.meta.dirname, '../../apps/frontend/src');
// A JSON answer followed by a type assertion; `as unknown` still has to be narrowed.
const cast =
  /\.json\(\)(?:\s*\.catch\((?:[^()]|\([^()]*\))*\))?\s*\)?\s*as\s+(?!unknown\b|Promise<unknown>)/g;
// The widget host hands source answers to widgets, which own those types.
const allowed = new Map([['features/widgets/widget-host.tsx', 1]]);

test('the web checks response shapes instead of asserting them', () => {
  const found = new Map();
  for (const file of readdirSync(root, { recursive: true })) {
    if (!/\.tsx?$/.test(file) || /\.test\./.test(file)) continue;
    const count = readFileSync(join(root, file), 'utf8').match(cast)?.length;
    if (count) found.set(relative(root, join(root, file)).replaceAll('\\', '/'), count);
  }
  assert.deepEqual(
    Object.fromEntries(found),
    Object.fromEntries(allowed),
    'Read answers with readJson from @/lib/response.',
  );
});
