// Holds the repository to the import cycles it already had on main. `import/no-cycle` is on for
// every file; the files listed in `import-cycle-baseline.json` are exempt in `oxlint.config.ts`
// because their cycles predate the rule. This script runs the rule without those exemptions and
// fails when a file outside the baseline starts a cycle, or when a baseline file has left every
// cycle and should be removed from the baseline.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = join(import.meta.dirname, '../..');
const baselineFile = join(import.meta.dirname, 'import-cycle-baseline.json');
export const readCycleBaseline = () => JSON.parse(readFileSync(baselineFile, 'utf8'));

/** Files that oxlint reports as part of an import cycle, with the rule forced on everywhere. */
export function cycleFiles(repo = root) {
  const dir = mkdtempSync(join(tmpdir(), 'homora-cycles-'));
  try {
    const config = join(dir, 'oxlint.json');
    writeFileSync(
      config,
      JSON.stringify({
        plugins: ['import', 'typescript'],
        rules: { 'import/no-cycle': ['error', { ignoreTypes: true }] },
      }),
    );
    const run = spawnSync(
      process.execPath,
      ['lint', '--no-script', '-c', config, '--format=json', '.'],
      { cwd: repo, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 },
    );
    const report = JSON.parse(run.stdout);
    const cycles = report.diagnostics.filter((d) => d.code === 'import(no-cycle)');
    return [...new Set(cycles.map((d) => d.filename))].sort((left, right) =>
      left.localeCompare(right),
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Compares the files in cycles with the baseline: new cycles and cycles that have gone. */
export function cycleDrift(found, baseline) {
  const allowed = new Set(baseline);
  const current = new Set(found);
  return {
    added: found.filter((file) => !allowed.has(file)),
    resolved: baseline.filter((file) => !current.has(file)),
  };
}

function main() {
  const { added, resolved } = cycleDrift(cycleFiles(), readCycleBaseline());
  for (const file of added) console.error(`${file}: starts an import cycle`);
  for (const file of resolved)
    console.error(`${file}: no longer in a cycle; remove it from import-cycle-baseline.json`);
  if (added.length > 0 || resolved.length > 0) {
    console.error('Break the cycle: move shared code to a leaf module both sides can import.');
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
