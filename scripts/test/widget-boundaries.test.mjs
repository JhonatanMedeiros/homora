import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import { test } from 'node:test';
import ts from 'typescript6';

const root = resolve(import.meta.dirname, '../..');
async function files(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  return (
    await Promise.all(
      entries.map((entry) =>
        entry.isDirectory()
          ? files(join(dir, entry.name))
          : /\.[cm]?[jt]sx?$/.test(entry.name)
            ? [join(dir, entry.name)]
            : [],
      ),
    )
  ).flat();
}
const literal = (node) =>
  node && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
    ? node.text
    : undefined;
function violations(source, file, types, host = false) {
  const parsed = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const problems = [];
  const moduleRoot = join(root, 'packages/widgets/src/widgets');
  const own = file.slice(moduleRoot.length + 1).split(sep)[0];
  function visit(node) {
    if (
      host &&
      ts.isBinaryExpression(node) &&
      [
        ts.SyntaxKind.EqualsEqualsToken,
        ts.SyntaxKind.EqualsEqualsEqualsToken,
        ts.SyntaxKind.ExclamationEqualsToken,
        ts.SyntaxKind.ExclamationEqualsEqualsToken,
      ].includes(node.operatorToken.kind) &&
      (types.includes(literal(node.left)) || types.includes(literal(node.right)))
    )
      problems.push('widget type comparison');
    let specifier;
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier)
      specifier = literal(node.moduleSpecifier);
    if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) && node.expression.text === 'require'))
    )
      specifier = literal(node.arguments[0]);
    if (!host && specifier) {
      const target = specifier.startsWith('.') ? resolve(dirname(file), specifier) : specifier;
      const other = types.filter((type) => type !== own);
      if (
        other.some(
          (type) =>
            target === join(moduleRoot, type) ||
            target.startsWith(join(moduleRoot, type) + sep) ||
            target === join(root, 'packages/widgets/src', `${type}.js`) ||
            target.startsWith(`@homora/widgets/${type}`),
        )
      )
        problems.push('cross-widget import');
      if (
        target.startsWith(join(root, 'apps') + sep) ||
        target.startsWith(join(root, 'packages/integrations') + sep) ||
        /^@homora\/(?:frontend|backend|integrations)(?:\/|$)/.test(target) ||
        target.startsWith('@/')
      )
        problems.push('application or integration import');
      if (
        !file
          .slice(moduleRoot.length + 1)
          .split(sep)
          .includes('ui') &&
        /^(?:react|react-dom|@homora\/ui)(?:\/|$)/.test(specifier)
      )
        problems.push('compiled UI import');
    }
    ts.forEachChild(node, visit);
  }
  visit(parsed);
  return problems;
}
test('widget modules and host respect boundaries', async () => {
  const dir = join(root, 'packages/widgets/src/widgets');
  const types = (await readdir(dir, { withFileTypes: true }))
    .filter((e) => e.isDirectory())
    .map((e) => e.name);
  const widgetFiles = await files(dir);
  const widgetSources = await Promise.all(widgetFiles.map((file) => readFile(file, 'utf8')));
  for (const [index, file] of widgetFiles.entries())
    assert.deepEqual(violations(widgetSources[index], file, types), [], file);
  const folders = ['apps/frontend/src', 'apps/playground/src', 'apps/backend/src'];
  const groups = await Promise.all(
    folders.map(async (folder) => {
      const paths = (await files(join(root, folder))).filter(
        (file) => !/\.(test|spec)\./.test(file),
      );
      const sources = await Promise.all(paths.map((file) => readFile(file, 'utf8')));
      return paths.map((file, index) => [file, sources[index]]);
    }),
  );
  for (const group of groups)
    for (const [file, source] of group)
      assert.deepEqual(violations(source, file, types, true), [], file);
  const file = join(dir, 'clock/definition.ts');
  assert.ok(violations("import React from 'react';", file, types).length);
  assert.ok(
    violations("import x from '../../../../../apps/backend/src/index.js';", file, types).length,
  );
  assert.ok(violations("import x from '../note/definition.js';", file, types).length);
  assert.ok(violations("if (type === 'clock') {}", file, types, true).length);
});

test('widget UI entries come from one export pattern, not per-widget manifest entries', async () => {
  const manifest = JSON.parse(await readFile(join(root, 'packages/widgets/package.json'), 'utf8'));
  assert.equal(manifest.exports['./*/ui'], './src/widgets/*/ui/index.tsx');
  const explicit = Object.keys(manifest.exports).filter(
    (key) => /^\.\/[a-z0-9-]+\/ui$/.test(key) && key !== './summary/ui',
  );
  assert.deepEqual(explicit, []);
  // UI libraries are optional peers: the backend imports the compiled definitions only.
  for (const name of ['react', 'react-dom', '@homora/ui'])
    assert.equal(manifest.peerDependenciesMeta?.[name]?.optional, true, name);
  assert.equal(manifest.dependencies?.react, undefined);
});
