// Fails when a node:sqlite `.get()` or `.all()` result is asserted to a type with `as`. Typed
// Drizzle queries need none, and prepared SQL validates its rows with Zod (ADR 0050). Tests may
// still assert the rows they inspect.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript6';

const root = join(import.meta.dirname, '../..');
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

/** Any asserted type except `unknown`, which only hides the row until something validates it. */
export function isUncheckedRowCast(typeText) {
  return typeText.replaceAll(/\s+/gu, ' ').trim() !== 'unknown';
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
  const found = Object.entries(collectCasts());
  for (const [file, casts] of found)
    for (const cast of casts) console.error(`${file}: unchecked SQL cast (${cast})`);
  if (found.length > 0) {
    console.error(
      'Use a typed Drizzle query, or validate the row with Zod beside the prepared SQL.',
    );
    process.exitCode = 1;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
