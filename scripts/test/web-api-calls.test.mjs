import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test } from 'node:test';

const root = join(import.meta.dirname, '../../apps/frontend/src');

function sources() {
  return readdirSync(root, { recursive: true })
    .filter((file) => /\.tsx?$/u.test(file) && !/\.test\./u.test(file))
    .map((file) => ({
      path: relative(root, join(root, file)).replaceAll('\\', '/'),
      text: readFileSync(join(root, file), 'utf8'),
    }));
}

function count(pattern) {
  const found = {};
  for (const { path, text } of sources()) {
    const matches = text.match(pattern)?.length;
    if (matches) found[path] = matches;
  }
  return found;
}

test('the web calls the API only through the contract client', () => {
  // Better Auth endpoints are not Homora contracts; the release feed is read as a capped stream.
  assert.deepEqual(
    count(/(?<![\w.])fetch\(/gu),
    { 'features/shell/releases/release-feed.ts': 1, 'lib/auth-request.ts': 1 },
    'Call the API with api.request from @/lib/api-client.',
  );
});

test('the web checks response shapes instead of asserting them', () => {
  // A JSON answer followed by a type assertion; `as unknown` still has to be narrowed.
  const cast =
    /\.json\(\)(?:\s*\.catch\((?:[^()]|\([^()]*\))*\))?\s*\)?\s*as\s+(?!unknown\b|Promise<unknown>)/gu;
  assert.deepEqual(count(cast), {}, 'Let the route contract parse the answer.');
});

test('only the widget host hands an unchecked answer on, to widgets that own its type', () => {
  assert.deepEqual(count(/const widgetData = <T,>\(value: unknown\) => value as T;/gu), {
    'features/workspace/widgets/widget-host.tsx': 1,
  });
});
