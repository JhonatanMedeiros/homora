// Fails when a file gains warnings for a rule kept as a warning, even if another file loses some.
// `--update` records the current per-file counts.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '../..');
const baselinePath = join(import.meta.dirname, 'lint-baseline.json');

function repoPath(filename, repo) {
  const absolute = isAbsolute(filename) ? filename : join(repo, filename);
  return relative(repo, absolute).split(sep).join('/');
}

export function countByFile(diagnostics, repo = root) {
  const counts = new Map();
  for (const diagnostic of diagnostics) {
    if (diagnostic.severity !== 'warning') continue;
    const rule = diagnostic.code;
    const file = repoPath(diagnostic.filename, repo);
    if (!counts.has(rule)) counts.set(rule, new Map());
    const files = counts.get(rule);
    files.set(file, (files.get(file) ?? 0) + 1);
  }
  return Object.fromEntries(
    [...counts.entries()]
      .toSorted(([left], [right]) => left.localeCompare(right))
      .map(([rule, files]) => [
        rule,
        Object.fromEntries(
          [...files.entries()].toSorted(([left], [right]) => left.localeCompare(right)),
        ),
      ]),
  );
}

export function compare(baseline, current) {
  const rules = new Set([...Object.keys(baseline), ...Object.keys(current)]);
  const grown = [];
  const shrunk = [];
  for (const rule of [...rules].toSorted()) {
    const before = baseline[rule] ?? {};
    const after = current[rule] ?? {};
    const files = new Set([...Object.keys(before), ...Object.keys(after)]);
    for (const file of [...files].toSorted()) {
      const was = before[file] ?? 0;
      const now = after[file] ?? 0;
      if (now > was) grown.push({ rule, file, before: was, after: now });
      else if (now < was) shrunk.push({ rule, file, before: was, after: now });
    }
  }
  return { grown, shrunk };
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
  const current = countByFile(lint());
  if (process.argv.includes('--update')) {
    writeFileSync(baselinePath, `${JSON.stringify(current, null, 2)}\n`);
    return;
  }
  const { grown, shrunk } = compare(JSON.parse(readFileSync(baselinePath, 'utf8')), current);
  for (const { rule, file, before, after } of grown)
    console.error(`${rule} ${file}: ${after} warnings, ${before} allowed`);
  for (const { rule, file, before, after } of shrunk)
    console.error(`${rule} ${file}: ${after} warnings, ${before} recorded`);
  if (grown.length > 0) {
    console.error('Fix the new warnings; `pnpm exec oxlint <files>` shows where they are.');
    process.exitCode = 1;
  } else if (shrunk.length > 0) {
    console.error('Record the smaller set with `pnpm lint:baseline`.');
    process.exitCode = 1;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
