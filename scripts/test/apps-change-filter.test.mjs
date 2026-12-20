import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

test('Android CI runs for the phone, its shared tokens, and its workflow', () => {
  const workflow = readFileSync(new URL('../../.github/workflows/ci.yml', import.meta.url), 'utf8');
  const pattern = workflow.match(/grep -qE '([^']+)' <<< "\$files"/)?.[1];
  assert.ok(pattern, 'Android change filter must exist in the workflow');
  const matches = (path) => spawnSync('grep', ['-qE', pattern], { input: path }).status === 0;
  for (const path of [
    'clients/mobile/src/ui.tsx',
    'packages/design-tokens/tokens.json',
    'packages/device-contract/fixtures/status.json',
    'packages/icons/src/index.ts',
    'patches/expo-widgets@58.0.30.patch',
    'bun.lock',
    'bunfig.toml',
    'package.json',
    '.github/workflows/clients.yml',
    '.nvmrc',
    '.bun-version',
  ])
    assert.equal(matches(path), true, path);
  for (const path of ['packages/ui/src/components/button.tsx', 'docs/architecture.md'])
    assert.equal(matches(path), false, path);
});
