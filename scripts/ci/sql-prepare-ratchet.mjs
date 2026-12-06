// Holds the backend to ADR 0050: stores query through Drizzle, and new prepared SQL is written only
// in `modules/monitoring/`, for analytical queries. Elsewhere each file keeps at most the `prepare()`
// calls recorded in the baseline, which only falls as stores move to Drizzle. Tests are excluded.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript6';

const root = join(import.meta.dirname, '../..');
const scanRoot = 'apps/backend/src';
export const ANALYTICAL = 'apps/backend/src/modules/monitoring/';
const baselineFile = join(import.meta.dirname, 'sql-prepare-baseline.json');

/** How many `prepare()` calls a source makes, on any receiver. */
export function prepareCalls(fileName, source) {
  const parsed = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true);
  let count = 0;
  function visit(node) {
    if (
      ts.isCallExpression(node) &&
      (ts.isPropertyAccessExpression(node.expression) ||
        ts.isPropertyAccessChain(node.expression)) &&
      node.expression.name.text === 'prepare'
    )
      count += 1;
    ts.forEachChild(node, visit);
  }
  visit(parsed);
  return count;
}

/** Prepared SQL per backend file outside the analytical folder, sorted by path. */
export function collectPrepared(repo = root) {
  const found = {};
  function walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      const name = relative(repo, path).split(sep).join('/');
      if (entry.isDirectory()) {
        if (!['node_modules', 'dist', 'test-support'].includes(entry.name)) walk(path);
      } else if (
        entry.name.endsWith('.ts') &&
        !/\.(test|spec)\.ts$/u.test(entry.name) &&
        !name.startsWith(ANALYTICAL)
      ) {
        const count = prepareCalls(path, readFileSync(path, 'utf8'));
        if (count > 0) found[name] = count;
      }
    }
  }
  walk(join(repo, scanRoot));
  return Object.fromEntries(
    Object.entries(found).toSorted(([left], [right]) => left.localeCompare(right)),
  );
}

export const readBaseline = () => JSON.parse(readFileSync(baselineFile, 'utf8'));

/** Files whose prepared SQL grew past the baseline, with both counts. */
export function excess(found, baseline) {
  return Object.entries(found)
    .filter(([file, count]) => count > (baseline[file] ?? 0))
    .map(([file, count]) => ({ file, count, allowed: baseline[file] ?? 0 }));
}

function main() {
  const found = collectPrepared();
  const over = excess(found, readBaseline());
  for (const { file, count, allowed } of over)
    console.error(`${file}: ${count} prepare() calls, ${allowed} allowed`);
  if (over.length > 0) {
    console.error(
      'Query through Drizzle (ADR 0050); prepared SQL belongs in monitoring analytics.',
    );
    process.exitCode = 1;
  } else if (process.argv.includes('--write')) {
    writeFileSync(baselineFile, `${JSON.stringify(found, null, 2)}\n`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
