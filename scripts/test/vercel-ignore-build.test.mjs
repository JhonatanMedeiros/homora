import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { after, test } from 'node:test';
import { pathToFileURL } from 'node:url';

const script = 'scripts/ci/vercel-ignore-build.mjs';
const repo = resolve(import.meta.dirname, '../..');
const { ignoreCommand } = JSON.parse(readFileSync(join(repo, 'vercel.json'), 'utf8'));
const SKIP = 0;
const BUILD = 1;

const root = mkdtempSync(join(tmpdir(), 'homora-ignore-build-'));
after(() => rmSync(root, { recursive: true, force: true }));
const origin = join(root, 'origin');
const bin = join(root, 'bin');
mkdirSync(bin);
symlinkSync(process.execPath, join(bin, 'bun'));
symlinkSync(Bun.which('git'), join(bin, 'git'));

const gitEnv = {
  ...process.env,
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_CONFIG_NOSYSTEM: '1',
  GIT_TERMINAL_PROMPT: '0',
  GIT_AUTHOR_NAME: 'Test',
  GIT_AUTHOR_EMAIL: 'test@example.com',
  GIT_COMMITTER_NAME: 'Test',
  GIT_COMMITTER_EMAIL: 'test@example.com',
};
const git = (cwd, ...args) =>
  execFileSync('git', args, { cwd, env: gitEnv, encoding: 'utf8', stdio: 'pipe' }).trim();

function commit(file) {
  mkdirSync(dirname(join(origin, file)), { recursive: true });
  writeFileSync(join(origin, file), `${file} ${Math.random()}\n`);
  git(origin, 'add', '-A');
  git(origin, 'commit', '-qm', file);
  return git(origin, 'rev-parse', 'HEAD');
}

mkdirSync(origin);
git(origin, 'init', '-qb', 'main');
commit('docs/index.md');
commit('apps/app.ts');

function branch(name, ...files) {
  git(origin, 'checkout', '-qb', name, 'main');
  const commits = files.map((file) => commit(file));
  git(origin, 'checkout', '-q', 'main');
  return commits;
}

/** Runs the configured command before installation, in a shallow clone without Node.js or a remote. */
function run(ref, env = {}) {
  const clone = mkdtempSync(join(root, 'clone-'));
  git(root, 'clone', '-q', '--depth=10', '--branch', ref, pathToFileURL(origin).href, clone);
  git(clone, 'remote', 'remove', 'origin');
  const clonedScript = join(clone, script);
  mkdirSync(dirname(clonedScript), { recursive: true });
  copyFileSync(join(repo, script), clonedScript);
  return spawnSync(ignoreCommand, {
    cwd: clone,
    encoding: 'utf8',
    shell: true,
    env: {
      ...gitEnv,
      PATH: bin,
      // Serves the GitHub address the script fetches from the local repository.
      GIT_CONFIG_COUNT: '1',
      GIT_CONFIG_KEY_0: `url.${pathToFileURL(origin).href}.insteadOf`,
      GIT_CONFIG_VALUE_0: 'https://github.com/example/site.git',
      VERCEL_ENV: ref === 'main' ? 'production' : 'preview',
      VERCEL_GIT_COMMIT_REF: ref,
      VERCEL_GIT_REPO_OWNER: 'example',
      VERCEL_GIT_REPO_SLUG: 'site',
      VERCEL_GIT_PREVIOUS_SHA: '',
      ...env,
    },
  }).status;
}

test('skips a new branch that only changes code', () => {
  branch('code-only', 'apps/app.ts');
  assert.equal(run('code-only'), SKIP);
});

test('builds a new branch that changes the documentation', () => {
  branch('docs-change', 'docs/guide.md');
  assert.equal(run('docs-change'), BUILD);
});

test('builds when a documentation commit sits under a code commit', () => {
  branch('docs-then-code', 'docs/guide.md', 'apps/app.ts');
  assert.equal(run('docs-then-code'), BUILD);
});

test('compares with the previous deployment when there is one', () => {
  const [docs] = branch('pushed-again', 'docs/guide.md', 'apps/app.ts');
  assert.equal(run('pushed-again', { VERCEL_GIT_PREVIOUS_SHA: docs }), SKIP);
  const before = git(origin, 'rev-parse', 'main');
  assert.equal(run('pushed-again', { VERCEL_GIT_PREVIOUS_SHA: before }), BUILD);
});

test('builds when it cannot compare', () => {
  branch('unsure', 'apps/app.ts');
  assert.equal(run('unsure', { VERCEL_GIT_PREVIOUS_SHA: '0'.repeat(40) }), BUILD);
  assert.equal(run('unsure', { VERCEL_GIT_REPO_SLUG: 'missing' }), BUILD);
  assert.equal(run('unsure', { VERCEL_GIT_REPO_OWNER: '' }), BUILD);
  assert.equal(run('main'), BUILD);
});

test('builds a branch that has no commit of its own', () => {
  git(origin, 'branch', 'untouched', 'main');
  assert.equal(run('untouched'), BUILD);
});
