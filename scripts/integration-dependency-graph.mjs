import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import ts from 'typescript6';

const within = (file, folder) => file === folder || file.startsWith(`${folder}${sep}`);
const literal = (node) =>
  node && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
    ? node.text
    : undefined;

async function files(folder) {
  let entries;
  try {
    entries = await readdir(folder, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
  return (
    await Promise.all(
      entries.map(async (entry) => {
        const path = join(folder, entry.name);
        if (entry.isDirectory()) return files(path);
        return /\.[cm]?[jt]sx?$/.test(entry.name) &&
          !/\.(test|spec|d)\.[cm]?[jt]sx?$/.test(entry.name)
          ? [path]
          : [];
      }),
    )
  ).flat();
}

async function workspaceManifests(root, parent) {
  const manifests = await Promise.all(
    (await readdir(join(root, parent), { withFileTypes: true })).map(async (entry) => {
      if (!entry.isDirectory()) return null;
      const folder = join(root, parent, entry.name);
      try {
        const manifest = JSON.parse(await readFile(join(folder, 'package.json'), 'utf8'));
        return { name: manifest.name, folder, manifest };
      } catch (error) {
        if (error.code === 'ENOENT') return null;
        throw error;
      }
    }),
  );
  return manifests.filter((item) => item !== null);
}

/** Build workspace-level runtime edges from declared dependencies and literal source imports. */
export async function workspaceGraph(root) {
  const workspaces = [
    ...(await workspaceManifests(root, 'apps')),
    ...(await workspaceManifests(root, 'packages')),
  ];
  const names = new Set(workspaces.map((item) => item.name));
  const graph = new Map(workspaces.map((item) => [item.name, new Set()]));
  await Promise.all(
    workspaces.map(async (workspace) => {
      const edges = graph.get(workspace.name);
      for (const name of Object.keys({
        ...workspace.manifest.dependencies,
        ...workspace.manifest.optionalDependencies,
        ...workspace.manifest.peerDependencies,
      }))
        if (names.has(name)) edges.add(name);
      const paths = await files(join(workspace.folder, 'src'));
      const sources = await Promise.all(
        paths.map(async (file) =>
          ts.createSourceFile(
            file,
            await readFile(file, 'utf8'),
            ts.ScriptTarget.Latest,
            true,
            ts.ScriptKind.TSX,
          ),
        ),
      );
      for (const [index, file] of paths.entries()) {
        const source = sources[index];
        const add = (specifier) => {
          if (!specifier) return;
          const target =
            specifier.startsWith('.') || specifier.startsWith('/')
              ? workspaces.find((item) => within(resolve(dirname(file), specifier), item.folder))
                  ?.name
              : workspaces.find(
                  (item) => specifier === item.name || specifier.startsWith(`${item.name}/`),
                )?.name;
          if (target && target !== workspace.name) edges.add(target);
        };
        const visit = (node) => {
          if (
            (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
            node.moduleSpecifier
          )
            add(literal(node.moduleSpecifier));
          if (
            ts.isCallExpression(node) &&
            (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
              (ts.isIdentifier(node.expression) && node.expression.text === 'require'))
          )
            add(literal(node.arguments[0]));
          ts.forEachChild(node, visit);
        };
        visit(source);
      }
    }),
  );
  return graph;
}

/** Return one shortest dependency chain to a forbidden workspace, including cycles safely. */
export function findForbiddenPath(graph, start, forbidden) {
  const queue = [[start]];
  const visited = new Set([start]);
  while (queue.length > 0) {
    const path = queue.shift();
    for (const next of graph.get(path.at(-1)) ?? []) {
      const candidate = [...path, next];
      if (forbidden.has(next)) return candidate;
      if (!visited.has(next)) {
        visited.add(next);
        queue.push(candidate);
      }
    }
  }
  return null;
}
