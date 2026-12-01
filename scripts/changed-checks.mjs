// Format, lint and type checks limited to a set of changed files, shared by the pre-push hook and
// `pnpm check:changed`. Output is captured so that only failures are printed.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';

export const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

export const maybeGit = (...args) => {
  try {
    return git(...args);
  } catch {
    // Not available, for example without an upstream branch.
  }
};

/** Files that differ from `base`, including deleted and untracked ones. */
export const changedSince = (base) => [
  ...new Set(
    [
      ...git('diff', '--name-only', '--no-renames', base).split('\n'),
      ...git('ls-files', '--others', '--exclude-standard').split('\n'),
    ].filter(Boolean),
  ),
];

export const run = (label, command, args) =>
  new Promise((resolve) => {
    const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    child.stdout.on('data', (chunk) => (output += chunk));
    child.stderr.on('data', (chunk) => (output += chunk));
    child.on('error', (error) => resolve({ label, ok: false, output: error.message }));
    child.on('close', (code) => resolve({ label, ok: code === 0, output }));
  });

const bin = (name) => new URL(`../node_modules/.bin/${name}`, import.meta.url).pathname;

export function staticChecks(changed) {
  const present = changed.filter((file) => existsSync(file));
  const source = present.filter((file) => /\.(?:[cm]?[jt]s|tsx)$/.test(file));
  const formattable = present.filter((file) =>
    /\.(?:[cm]?[jt]sx?|json|md|html|css|ya?ml)$/.test(file),
  );
  // A deleted file can break the types of the files that imported it.
  const typed = changed.some((file) => /\.(?:tsx?|json)$/.test(file));

  const checks = [];
  if (formattable.length > 0)
    checks.push(
      run('format', bin('oxfmt'), ['--check', '--no-error-on-unmatched-pattern', ...formattable]),
    );
  if (source.length > 0)
    checks.push(
      run('lint', bin('oxlint'), ['--quiet', '--no-error-on-unmatched-pattern', ...source]),
    );
  // Warnings are counted over the whole repository, so a changed file cannot add one unnoticed.
  if (source.length > 0) checks.push(run('lint warnings', 'node', ['scripts/ci/lint-ratchet.mjs']));
  if (typed) checks.push(run('types', 'node', ['scripts/ci/typecheck.mjs']));
  return { checks, typed };
}

export function reportFailures(results) {
  for (const { label, ok, output } of results) {
    if (!ok) console.error(`\n✖ ${label}\n${output.trim()}`);
  }
  return results.filter((result) => !result.ok).map((result) => result.label);
}
