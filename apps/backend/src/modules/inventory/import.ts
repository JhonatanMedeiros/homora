/**
 * Spreadsheet import: what would be created, then all of it or none. A row that matches something
 * stored (serial, tag, or name within its category) is skipped unless the person asks for it, so
 * reading the same file twice does not silently double the inventory.
 */
import { createHash } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { InventoryImportPreview, ImportRow } from '@homora/contracts';
import { inventoryAssets, inventoryCategories, syncDatabase } from '@homora/db';
import { eq } from 'drizzle-orm';
import { atomically } from '../../core/atomically.js';
import { insertAsset } from './assets/index.js';
import { InventoryError } from './errors.js';
import { rowReader, type ReadRow } from './import-rows.js';

type Match = { uid: string; name: string } | null;

const folded = (text: string) => text.trim().toLocaleLowerCase('en');

/** The identities a record can be recognised by. */
const keys = (item: { serial: string; assetTag: string; name: string; categoryUid: string }) => [
  ...(item.serial ? [`serial:${folded(item.serial)}`] : []),
  ...(item.assetTag ? [`tag:${folded(item.assetTag)}`] : []),
  `name:${item.categoryUid}:${folded(item.name)}`,
];

function storedKeys(db: DatabaseSync) {
  const known = new Map<string, Match>();
  const held = syncDatabase(db)
    .select({
      uid: inventoryAssets.uid,
      name: inventoryAssets.name,
      serial: inventoryAssets.serial,
      assetTag: inventoryAssets.assetTag,
      categoryUid: inventoryCategories.uid,
    })
    .from(inventoryAssets)
    .innerJoin(inventoryCategories, eq(inventoryCategories.id, inventoryAssets.categoryId))
    .all();
  for (const item of held)
    for (const key of keys(item)) known.set(key, { uid: item.uid, name: item.name });
  return known;
}

function assess(db: DatabaseSync, rows: readonly ImportRow[]) {
  const read = rowReader(db);
  const known = storedKeys(db);
  const assessed = rows.map((row): ReadRow & InventoryImportPreview['rows'][number] => {
    const { input, invalid } = read(row);
    if (!input) return { input, invalid, status: 'invalid', duplicateOf: null };
    const found = keys(input).find((key) => known.has(key));
    const duplicateOf = found ? known.get(found)! : null;
    for (const key of keys(input)) if (!known.has(key)) known.set(key, null);
    return { input, invalid, status: found ? 'duplicate' : 'create', duplicateOf };
  });
  const report = assessed.map(({ status, invalid, duplicateOf }) => ({
    status,
    invalid,
    duplicateOf,
  }));
  const fingerprint = createHash('sha256')
    .update(JSON.stringify([rows, report]))
    .digest('hex');
  return { assessed, report, fingerprint };
}

export function previewImport(
  db: DatabaseSync,
  rows: readonly ImportRow[],
): InventoryImportPreview {
  const { report, fingerprint } = assess(db, rows);
  return { rows: report, fingerprint };
}

export function applyImport(
  db: DatabaseSync,
  input: { rows: readonly ImportRow[]; fingerprint: string; includeDuplicates: boolean },
) {
  return atomically(db, () => {
    const { assessed, fingerprint } = assess(db, input.rows);
    if (fingerprint !== input.fingerprint) throw new InventoryError('inventory-import-stale');
    if (assessed.some((row) => row.status === 'invalid'))
      throw new InventoryError('inventory-import-invalid');
    const chosen = assessed.filter((row) => input.includeDuplicates || row.status === 'create');
    const uids = chosen.map((row) => insertAsset(db, row.input!).uid);
    return { uids, skipped: assessed.length - chosen.length };
  });
}
