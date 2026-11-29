// Runs before every `git push` (see .husky/pre-push): formatting, lint and types on what the push
// changes, in a few seconds. CI runs the same checks, so this only moves the failure earlier.
import { changedSince, maybeGit, reportFailures, staticChecks } from './changed-checks.mjs';

const TARGET_SECONDS = 9;

// Files this push adds to the remote: against the upstream branch, else where the branch left main.
const base =
  maybeGit('rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{upstream}') ??
  maybeGit('merge-base', 'HEAD', 'origin/main') ??
  'HEAD~1';
const changed = changedSince(base);

const started = performance.now();
const results = await Promise.all(staticChecks(changed).checks);
const seconds = (performance.now() - started) / 1000;
const failed = reportFailures(results);
const scope = `${changed.length} changed file${changed.length === 1 ? '' : 's'}`;
if (failed.length > 0) {
  console.error(
    `\npre-push: ${failed.join(', ')} failed (${scope}, ${seconds.toFixed(1)}s). Fix it and push again.`,
  );
  process.exit(1);
}
const slow =
  seconds > TARGET_SECONDS ? ` - over the ${TARGET_SECONDS}s target, find what got slower` : '';
console.log(
  `pre-push: ${results.length} checks passed on ${scope} in ${seconds.toFixed(1)}s${slow}`,
);
