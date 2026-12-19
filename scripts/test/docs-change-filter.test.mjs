import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

const workflow = readFileSync(new URL('../../.github/workflows/ci.yml', import.meta.url), 'utf8');
const pattern = workflow.match(/grep -qvE '([^']+)' <<< "\$files"/)?.[1];

/** Mirrors the workflow: documentation-only when no changed file falls outside the pattern. */
const docsOnly = (files) =>
  files.length > 0 &&
  spawnSync('grep', ['-qvE', pattern], { input: `${files.join('\n')}\n` }).status !== 0;

test('the documentation-only filter exists in the workflow', () => {
  assert.ok(pattern, 'documentation-only filter must exist in the workflow');
});

test('a pull request that changes only documentation skips the heavy jobs', () => {
  assert.equal(docsOnly(['docs/evolution.md']), true);
  assert.equal(docsOnly(['docs/pt-BR/user-guide/phone-and-watch.md', 'README.md']), true);
  assert.equal(
    docsOnly(['docs/public/og.png', 'docs/.vitepress/config.mts', 'CHANGELOG.md']),
    true,
  );
});

test('any change outside the documentation runs everything', () => {
  for (const files of [
    ['docs/evolution.md', 'apps/backend/src/server.ts'],
    ['apps/frontend/README.md'],
    ['packages/integrations/README.md'],
    ['.agents/skills/homora-pr/SKILL.md'],
    ['.github/workflows/ci.yml'],
    ['Dockerfile'],
    ['docker/default.conf.template'],
    ['package.json'],
    ['notes.md.bak'],
  ])
    assert.equal(docsOnly(files), false, files.join(', '));
});

test('validate accepts a skipped test, image or end-to-end job only for documentation', () => {
  assert.match(
    workflow,
    /DOCS_ONLY: \$\{\{ needs\.changes\.result == 'success' && needs\.changes\.outputs\.docs_only == 'true' \}\}/,
  );
  assert.match(workflow, /\[ "\$result" != skipped \] \|\| \[ "\$DOCS_ONLY" != true \]/);
});
