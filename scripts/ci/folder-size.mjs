import { readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = join(import.meta.dirname, '../..');
const scanRoots = ['apps/backend/src/modules', 'apps/frontend/src/features'];
export const folderLimit = 40;

export function oversizedFolders(repo = root) {
  const found = [];
  function walk(dir) {
    const entries = readdirSync(dir, { withFileTypes: true });
    const count = entries.filter((entry) => entry.isFile() || entry.isSymbolicLink()).length;
    if (count > folderLimit)
      found.push({ folder: relative(repo, dir).split(sep).join('/'), count });
    for (const entry of entries) if (entry.isDirectory()) walk(join(dir, entry.name));
  }
  for (const scan of scanRoots) walk(join(repo, scan));
  return found.toSorted((left, right) => left.folder.localeCompare(right.folder));
}

function main() {
  const oversized = oversizedFolders();
  for (const { folder, count } of oversized)
    console.error(`${folder}: ${count} direct files (limit ${folderLimit})`);
  if (oversized.length > 0) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
