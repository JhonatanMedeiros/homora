import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

const run = (tag) =>
  spawnSync(process.execPath, ['scripts/ci/app-version.mjs', tag], { encoding: 'utf8' });

test('derives a version and a growing version code from a release tag', () => {
  assert.equal(run('v0.8.0').stdout, 'version=0.8.0\nversion-code=8000\n');
  assert.equal(run('v1.2.3').stdout, 'version=1.2.3\nversion-code=1002003\n');
  assert.equal(run('v0.9.0-beta.1').stdout, 'version=0.9.0-beta.1\nversion-code=9000\n');
});

test('refuses what is not a release tag', () => {
  for (const tag of ['', '0.8.0', 'v0.8', 'v0.1000.0', 'v1.0.0\nsigned=true'])
    assert.equal(run(tag).status, 2, tag);
});
