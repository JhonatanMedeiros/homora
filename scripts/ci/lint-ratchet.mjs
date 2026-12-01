// Fails when a rule kept as a warning gains warnings. `--update` records the current counts.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '../..');
const baselinePath = join(import.meta.dirname, 'lint-baseline.json');

export function countByRule(diagnostics) {
  const counts = {};
  for (const { severity, code } of diagnostics) {
    if (severity === 'warning') counts[code] = (counts[code] ?? 0) + 1;
  }
  return Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)));
}

export function compare(baseline, current) {
  const rules = new Set([...Object.keys(baseline), ...Object.keys(current)]);
  const changes = [...rules].map((rule) => ({
    rule,
    before: baseline[rule] ?? 0,
    after: current[rule] ?? 0,
  }));
  return {
    grown: changes.filter((change) => change.after > change.before),
    shrunk: changes.filter((change) => change.after < change.before),
  };
}

function lint() {
  const oxlint = join(
    dirname(createRequire(import.meta.url).resolve('oxlint/package.json')),
    'bin/oxlint',
  );
  const run = spawnSync(process.execPath, [oxlint, '--format', 'json', '.'], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
  });
  try {
    return JSON.parse(run.stdout).diagnostics;
  } catch {
    throw new Error(`oxlint did not report results: ${run.error?.message ?? run.stderr}`);
  }
}

function main() {
  const current = countByRule(lint());
  if (process.argv.includes('--update')) {
    writeFileSync(baselinePath, `${JSON.stringify(current, null, 2)}\n`);
    return;
  }
  const { grown, shrunk } = compare(JSON.parse(readFileSync(baselinePath, 'utf8')), current);
  for (const { rule, before, after } of grown)
    console.error(`${rule}: ${after} warnings, ${before} allowed`);
  if (grown.length > 0) {
    console.error('Fix the new warnings; `pnpm exec oxlint <files>` shows where they are.');
    process.exitCode = 1;
  } else if (shrunk.length > 0) {
    console.log('Fewer lint warnings: record them with `pnpm lint:baseline`.');
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
