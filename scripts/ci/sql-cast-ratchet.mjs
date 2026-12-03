// Fails when a node:sqlite `.get()` or `.all()` result gains or loses an `as {` or `as SomeType[]`
// cast. New and moved queries validate rows with Zod (ADR 0041). `--update` rewrites the baseline.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript6';

const root = join(import.meta.dirname, '../..');
const baselinePath = join(import.meta.dirname, 'sql-cast-baseline.json');
const scanRoots = ['apps/backend/src', 'apps/backend/bench'];

function isAccess(node) {
  return (
    node.kind === ts.SyntaxKind.PropertyAccessExpression ||
    node.kind === ts.SyntaxKind.PropertyAccessChain
  );
}

function unwrap(node) {
  let current = node;
  while (
    ts.isParenthesizedExpression(current) ||
    ts.isAsExpression(current) ||
    ts.isTypeAssertionExpression(current) ||
    ts.isSatisfiesExpression(current) ||
    ts.isNonNullExpression(current)
  )
    current = current.expression;
  return current;
}

function calledName(node) {
  const call = unwrap(node);
  if (!ts.isCallExpression(call) || !isAccess(call.expression)) return;
  return call.expression.name.text;
}

/** A prepared statement, or a value assigned from `prepare()`. */
function preparedNames(sourceFile) {
  const names = new Set();
  function bind(name, initializer) {
    if (calledName(initializer) !== 'prepare') return;
    if (ts.isIdentifier(name)) names.add(name.text);
    else if (isAccess(name)) names.add(name.name.text);
  }
  function visit(node) {
    if (
      (ts.isVariableDeclaration(node) ||
        ts.isPropertyDeclaration(node) ||
        ts.isPropertyAssignment(node)) &&
      node.initializer
    )
      bind(node.name, node.initializer);
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken)
      bind(node.left, node.right);
    ts.forEachChild(node, visit);
  }
  visit(sourceFile);
  return names;
}

function readsPrepared(expression, names) {
  const call = unwrap(expression);
  if (!ts.isCallExpression(call) || !isAccess(call.expression)) return;
  const method = call.expression.name.text;
  if (method !== 'get' && method !== 'all') return;
  const receiver = call.expression.expression;
  if (calledName(receiver) === 'prepare') return method;
  const receiverName = ts.isIdentifier(receiver)
    ? receiver.text
    : isAccess(receiver)
      ? receiver.name.text
      : '';
  if (receiverName !== '' && names.has(receiverName)) return method;
}

/** `as { ... }` or `as SomeType[]`, including a union that starts that way. */
export function isUncheckedRowCast(typeText) {
  const text = typeText.replaceAll(/\s+/gu, ' ').trim();
  return (
    text.startsWith('{') || /^[A-Za-z_$][\w$]*\[\]/u.test(text) || /^\([^)]*\)\[\]/u.test(text)
  );
}

export function castsInSource(fileName, source) {
  const parsed = ts.createSourceFile(
    fileName,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );
  const names = preparedNames(parsed);
  const found = [];
  function visit(node) {
    const typeNode = ts.isAsExpression(node)
      ? node.type
      : ts.isTypeAssertionExpression(node)
        ? node.type
        : undefined;
    if (typeNode) {
      const method = readsPrepared(node.expression, names);
      const text = typeNode.getText(parsed).replaceAll(/\s+/gu, ' ').trim();
      if (method && isUncheckedRowCast(text)) found.push(`${method} ${text}`);
    }
    ts.forEachChild(node, visit);
  }
  visit(parsed);
  return found;
}

function tally(list) {
  const counts = new Map();
  for (const item of list ?? []) counts.set(item, (counts.get(item) ?? 0) + 1);
  return counts;
}

export function compare(baseline, current) {
  const files = new Set([...Object.keys(baseline), ...Object.keys(current)]);
  const added = [];
  const removed = [];
  for (const file of [...files].toSorted()) {
    const before = tally(baseline[file]);
    const after = tally(current[file]);
    for (const cast of new Set([...before.keys(), ...after.keys()])) {
      const delta = (after.get(cast) ?? 0) - (before.get(cast) ?? 0);
      if (delta > 0) added.push({ file, cast, count: delta });
      else if (delta < 0) removed.push({ file, cast, count: -delta });
    }
  }
  return { added, removed };
}

export function collectCasts(repo = root) {
  const found = {};
  function walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== 'node_modules' && entry.name !== 'dist') walk(path);
      } else if (entry.name.endsWith('.ts') && !/\.(test|spec)\.ts$/u.test(entry.name)) {
        const casts = castsInSource(path, readFileSync(path, 'utf8')).toSorted();
        if (casts.length > 0) found[relative(repo, path).split(sep).join('/')] = casts;
      }
    }
  }
  for (const scan of scanRoots) walk(join(repo, scan));
  return Object.fromEntries(
    Object.entries(found).toSorted(([left], [right]) => left.localeCompare(right)),
  );
}

function main() {
  const current = collectCasts();
  if (process.argv.includes('--update')) {
    writeFileSync(baselinePath, `${JSON.stringify(current, null, 2)}\n`);
    return;
  }
  const { added, removed } = compare(JSON.parse(readFileSync(baselinePath, 'utf8')), current);
  for (const { file, cast, count } of added)
    console.error(`${file}: ${count} new unchecked SQL cast (${cast})`);
  for (const { file, cast, count } of removed)
    console.error(
      `${file}: ${count} cast removed (${cast}); refresh the baseline if that was intended`,
    );
  if (added.length > 0) {
    console.error('Validate the row with Zod beside the query instead of asserting it.');
    process.exitCode = 1;
  } else if (removed.length > 0) {
    console.error('Record the smaller set with `node scripts/ci/sql-cast-ratchet.mjs --update`.');
    process.exitCode = 1;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
