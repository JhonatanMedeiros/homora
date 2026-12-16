import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { folderLimit, oversizedFolders } from '../ci/folder-size.mjs';

test('counts direct files, including tests and translations, independently in nested folders', () => {
  const repo = mkdtempSync(join(tmpdir(), 'homora-folder-size-'));
  try {
    const backend = join(repo, 'apps/backend/src/modules/example');
    const frontend = join(repo, 'apps/frontend/src/features/example');
    mkdirSync(join(backend, 'nested'), { recursive: true });
    mkdirSync(frontend, { recursive: true });
    for (let i = 0; i < folderLimit; i++) writeFileSync(join(backend, `${i}.test.ts`), '');
    writeFileSync(join(backend, 'nested', 'strings.pt-br.ts'), '');
    assert.deepEqual(oversizedFolders(repo), []);
    writeFileSync(join(backend, 'strings.en.ts'), '');
    assert.deepEqual(oversizedFolders(repo), [
      { folder: 'apps/backend/src/modules/example', count: 41 },
    ]);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('the repository stays within the folder limit', () => {
  assert.deepEqual(oversizedFolders(resolve(import.meta.dirname, '../..')), []);
});
