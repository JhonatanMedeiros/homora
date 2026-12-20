// Vercel's Ignored Build Step: exit 0 skips the documentation build and exit 1 runs it.
// Anything uncertain builds, so a documentation change is never left unpublished.
import { execFileSync } from 'node:child_process';

// Everything `bun run docs:build` reads. Add to it when the site starts using a file elsewhere.
export const siteInputs = [
  'docs',
  'scripts/ci/vercel-ignore-build.mjs',
  'vercel.json',
  'package.json',
  'bun.lock',
  'bunfig.toml',
  '.bun-version',
];

const git = (...args) =>
  execFileSync('git', args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  }).trim();

// A branch's first deployment has no previous one to compare with, so compare with where the
// branch left main. Vercel's clone is shallow and may lack both main and a remote.
function branchPoint(env) {
  const branch = env.VERCEL_GIT_COMMIT_REF;
  const owner = env.VERCEL_GIT_REPO_OWNER;
  const slug = env.VERCEL_GIT_REPO_SLUG;
  if (env.VERCEL_ENV !== 'preview' || !branch || branch === 'main' || !owner || !slug) return;

  git('fetch', '--no-tags', '--depth=100', `https://github.com/${owner}/${slug}.git`, 'main');
  const base = git('merge-base', 'HEAD', 'FETCH_HEAD');
  // A branch with nothing of its own would compare a commit with itself and always be skipped.
  return base === git('rev-parse', 'HEAD') ? undefined : base;
}

function decide(env) {
  const base = env.VERCEL_GIT_PREVIOUS_SHA || branchPoint(env);
  if (!base) return { build: true, reason: 'there is no commit to compare with' };

  try {
    git('diff', '--quiet', base, 'HEAD', '--', ...siteInputs);
  } catch (error) {
    if (error.status !== 1) throw error;
    return { build: true, reason: `site inputs changed since ${base}` };
  }
  return { build: false, reason: `no site input changed since ${base}` };
}

let result;
try {
  result = decide(process.env);
} catch (error) {
  result = { build: true, reason: `the comparison failed: ${error.message}` };
}

console.log(`${result.build ? 'Building' : 'Skipping the build'}: ${result.reason}`);
process.exitCode = result.build ? 1 : 0;
