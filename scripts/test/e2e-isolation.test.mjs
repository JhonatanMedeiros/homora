import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { e2eImage } from '../../e2e/support/image.ts';
import { isLive } from '../../e2e/support/runs.ts';

test('each checkout builds and tests its own end-to-end image', () => {
  const main = e2eImage({}, '/home/dev/homora');
  const worktree = e2eImage({}, '/home/dev/worktrees/feature');
  assert.match(main, /^homora-e2e:homora-[0-9a-f]{8}$/);
  assert.match(worktree, /^homora-e2e:feature-[0-9a-f]{8}$/);
  // Folders with the same name in different places are told apart.
  assert.notEqual(e2eImage({}, '/a/homora'), e2eImage({}, '/b/homora'));
  assert.equal(e2eImage({}, '/a/homora'), e2eImage({}, '/a/homora'));
});

test('a folder name becomes a valid Docker tag', () => {
  assert.match(e2eImage({}, '/x/.My Work Tree!'), /^homora-e2e:my-work-tree-[0-9a-f]{8}$/);
  assert.match(e2eImage({}, '/x/...'), /^homora-e2e:[0-9a-f]{8}$/);
  assert.ok(e2eImage({}, `/x/${'a'.repeat(300)}`).length <= 128);
});

test('an explicit image wins, which is how CI names the image it built', () => {
  assert.equal(e2eImage({ HOMORA_E2E_IMAGE: 'homora-e2e:ci' }, '/x/homora'), 'homora-e2e:ci');
});

test('only runs whose runner has exited count as leftovers', async () => {
  assert.equal(isLive(String(process.pid)), true);
  const child = spawn(process.execPath, ['-e', '']);
  await once(child, 'exit');
  assert.equal(isLive(String(child.pid)), false);
  for (const run of ['', 'abc', '0', '-1', '1.5']) assert.equal(isLive(run), false, run);
});
