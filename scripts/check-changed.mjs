// `pnpm check:changed [--base <ref>]`: format, lint and types on what the branch changes, then the
// script tests and the tests the diff can reach. Prints only failures. The base defaults to
// origin/main; uncommitted and untracked files are always included.
import { readdirSync } from 'node:fs';
import { changedSince, git, reportFailures, run, staticChecks } from './changed-checks.mjs';

const args = process.argv.slice(2);
const baseRef = args.includes('--base') ? args[args.indexOf('--base') + 1] : 'origin/main';
const started = performance.now();
const finish = (results) => {
  const failed = reportFailures(results);
  if (failed.length === 0) return;
  console.error(`\ncheck:changed: ${failed.join(', ')} failed.`);
  process.exit(1);
};

let base;
try {
  base = git('merge-base', 'HEAD', baseRef);
} catch {
  console.error(`check:changed: cannot compare with "${baseRef}". Fetch it or pass --base <ref>.`);
  process.exit(2);
}
const changed = changedSince(base);
if (changed.length === 0) {
  console.log(`check:changed: nothing changed since ${baseRef}.`);
  process.exit(0);
}

const { checks, typed } = staticChecks(changed);
finish(await Promise.all(checks));
// The tests import the compiled workspace packages; the type check has already built them.
if (!typed) finish([await run('build packages', 'node', ['scripts/ci/build-packages.mjs'])]);

const scriptTests = readdirSync('scripts/test')
  .filter((file) => file.endsWith('.test.mjs'))
  .map((file) => `scripts/test/${file}`);
finish([await run('script tests', 'node', ['--test', ...scriptTests])]);

const selection = await run('test selection', 'node', [
  'scripts/ci/select-tests.mjs',
  '--base',
  baseRef,
]);
finish([selection]);
// The selection prints its reasoning on stderr and one file, ALL or NONE per line on stdout.
const selected = selection.output
  .split('\n')
  .filter((line) => line === 'ALL' || line === 'NONE' || /\.test\.tsx?$/.test(line));
if (selected.length === 0)
  finish([{ ...selection, ok: false, label: 'test selection returned nothing' }]);
if (!selected.includes('NONE')) {
  const files = selected.includes('ALL') ? [] : selected;
  finish([await run('tests', 'pnpm', ['exec', 'vitest', 'run', ...files])]);
}

const seconds = ((performance.now() - started) / 1000).toFixed(1);
const scope = selected.includes('ALL')
  ? 'all tests'
  : `${selected.includes('NONE') ? 0 : selected.length} test files`;
console.log(`check:changed: passed on ${changed.length} changed files, ${scope}, in ${seconds}s.`);
