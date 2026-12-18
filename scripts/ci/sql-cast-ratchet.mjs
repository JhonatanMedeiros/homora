// Fails when a node:sqlite `.get()` or `.all()` result is asserted to a type with `as`. Typed
// Drizzle queries need none, and prepared SQL validates its rows with Zod (ADR 0050). Tests may
// still assert the rows they inspect.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseSource, walkAst } from '../parse-typescript.mjs';

const root = join(import.meta.dirname, '../..');
const scanRoots = ['apps/backend/src', 'apps/backend/bench'];

const WRAPPERS = new Set([
  'ChainExpression',
  'ParenthesizedExpression',
  'TSAsExpression',
  'TSTypeAssertion',
  'TSSatisfiesExpression',
  'TSNonNullExpression',
]);

function isAccess(node) {
  return node?.type === 'MemberExpression' && !node.computed && node.property.type === 'Identifier';
}

function unwrap(node) {
  let current = node;
  while (current && WRAPPERS.has(current.type)) current = current.expression;
  return current;
}

function calledName(node) {
  const call = unwrap(node);
  if (call?.type !== 'CallExpression' || !isAccess(call.callee)) return;
  return call.callee.property.name;
}

/** A prepared statement, or a value assigned from `prepare()`. */
function preparedNames(sourceFile) {
  const names = new Set();
  function bind(name, initializer) {
    if (calledName(initializer) !== 'prepare') return;
    if (name?.type === 'Identifier') names.add(name.name);
    else if (isAccess(name)) names.add(name.property.name);
  }
  walkAst(sourceFile, (node) => {
    if (node.type === 'VariableDeclarator' && node.init) bind(node.id, node.init);
    if (
      (node.type === 'PropertyDefinition' || node.type === 'Property') &&
      !node.computed &&
      node.value
    )
      bind(node.key, node.value);
    if (node.type === 'AssignmentExpression' && node.operator === '=') bind(node.left, node.right);
  });
  return names;
}

function readsPrepared(expression, names) {
  const call = unwrap(expression);
  if (call?.type !== 'CallExpression' || !isAccess(call.callee)) return;
  const method = call.callee.property.name;
  if (method !== 'get' && method !== 'all') return;
  const receiver = call.callee.object;
  if (calledName(receiver) === 'prepare') return method;
  const receiverName =
    receiver.type === 'Identifier'
      ? receiver.name
      : isAccess(receiver)
        ? receiver.property.name
        : '';
  if (receiverName !== '' && names.has(receiverName)) return method;
}

/** Any asserted type except `unknown`, which only hides the row until something validates it. */
export function isUncheckedRowCast(typeText) {
  return typeText.replaceAll(/\s+/gu, ' ').trim() !== 'unknown';
}

export function castsInSource(fileName, source) {
  const parsed = parseSource(fileName, source, 'ts');
  const names = preparedNames(parsed);
  const found = [];
  walkAst(parsed, (node) => {
    if (node.type !== 'TSAsExpression' && node.type !== 'TSTypeAssertion') return;
    const method = readsPrepared(node.expression, names);
    const text = source
      .slice(node.typeAnnotation.start, node.typeAnnotation.end)
      .replaceAll(/\s+/gu, ' ')
      .trim();
    if (method && isUncheckedRowCast(text)) found.push(`${method} ${text}`);
  });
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
        const casts = castsInSource(path, readFileSync(path, 'utf8')).toSorted((left, right) =>
          left.localeCompare(right),
        );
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
