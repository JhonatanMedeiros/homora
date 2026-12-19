import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

const repo = resolve(import.meta.dirname, '../..');

// The skill ships inside the Playwright package, so it changes with each version. When this fails
// after an update, copy the regenerated skill as the message says.
test('the vendored playwright-trace skill matches the installed Playwright', () => {
  const dir = mkdtempSync(join(tmpdir(), 'homora-playwright-skills-'));
  try {
    writeFileSync(join(dir, 'package.json'), '{}');
    execFileSync(join(repo, 'node_modules/.bin/playwright'), ['init-skills', '--loop', 'agents'], {
      cwd: dir,
      stdio: 'ignore',
    });
    const file = '.agents/skills/playwright-trace/SKILL.md';
    assert.equal(
      readFileSync(join(repo, file), 'utf8'),
      readFileSync(join(dir, file), 'utf8'),
      `${file} is out of date: run "bun run --bun playwright init-skills --loop agents" in an empty ` +
        'folder and copy its playwright-trace skill over the one in the repository.',
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
