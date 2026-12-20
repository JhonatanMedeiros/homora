// Runs application and package tests locally or selects and shards them for CI.
import { execFileSync, spawnSync } from 'node:child_process';
import { availableParallelism } from 'node:os';

const args = process.argv.slice(2);
const shard = args[0]?.match(/^\d+\/\d+$/)?.[0];
if (shard) args.shift();

const { GITHUB_EVENT_NAME: event, GITHUB_BASE_REF: baseBranch } = process.env;
let files = [];
if (shard && event === 'pull_request' && baseBranch) {
  const selection = execFileSync(
    process.execPath,
    ['scripts/ci/select-tests.mjs', '--base', `origin/${baseBranch}`],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] },
  ).trim();
  if (selection === 'NONE') {
    console.log('No test can be reached by this diff.');
    process.exit(0);
  }
  if (selection !== 'ALL') files = selection.split('\n');
}

const testArgs = [
  'test',
  '--conditions=@homora/source',
  '--tsconfig-override=apps/frontend/tsconfig.json',
  '--preload=./test.setup.ts',
  '--timeout=15000',
  '--isolate',
  '--path-ignore-patterns=**/dist/**',
  ...(args.includes('--watch') ? [] : [`--parallel=${Math.min(availableParallelism(), 8)}`]),
];
// Bun isolates files, so CI can keep the cases in each file in declaration order.
if (shard) testArgs.push(`--shard=${shard}`, '--pass-with-no-tests');
const paths = args.some((arg) => !arg.startsWith('-')) ? [] : ['./apps', './packages'];
process.exit(
  spawnSync(process.execPath, [...testArgs, ...args, ...(files.length > 0 ? files : paths)], {
    stdio: 'inherit',
  }).status ?? 1,
);
