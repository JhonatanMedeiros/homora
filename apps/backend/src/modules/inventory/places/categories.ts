import type { DatabaseSync } from 'node:sqlite';
import { asc, count, eq } from 'drizzle-orm';
import { z } from 'zod';
import {
  categoryFieldSchema,
  type InventoryCategory,
  type InventoryCategoryInput,
} from '@homora/contracts';
import { inventoryAssets, inventoryCategories, syncDatabase } from '@homora/db';
import { INVENTORY_LIMITS } from '@homora/shared';
import { atomically } from '../../../core/atomically.js';
import { InventoryError } from '../errors.js';
import { categoryRow, newUid, requireRoom, requireVersion } from '../lookups.js';

const categories = inventoryCategories;
export const storedFields = (text: string) => z.array(categoryFieldSchema).parse(JSON.parse(text));

export function listCategories(db: DatabaseSync): InventoryCategory[] {
  const store = syncDatabase(db);
  const used = new Map(
    store
      .select({ id: inventoryAssets.categoryId, n: count() })
      .from(inventoryAssets)
      .groupBy(inventoryAssets.categoryId)
      .all()
      .map((row) => [row.id, row.n]),
  );
  return store
    .select()
    .from(categories)
    .orderBy(asc(categories.kind), asc(categories.id))
    .all()
    .map((row) => ({
      uid: row.uid,
      key: row.key,
      name: row.name,
      kind: row.kind,
      fields: storedFields(row.fields),
      assetCount: used.get(row.id) ?? 0,
      version: row.version,
    }));
}

function requireFreeName(db: DatabaseSync, name: string, ownUid?: string) {
  if (!name) return;
  const wanted = name.toLocaleLowerCase('en');
  const clash = listCategories(db).some(
    (item) => item.uid !== ownUid && item.name.toLocaleLowerCase('en') === wanted,
  );
  if (clash) throw new InventoryError('inventory-duplicate-name');
}

function distinctFields(input: InventoryCategoryInput) {
  if (new Set(input.fields.map((field) => field.key)).size !== input.fields.length)
    throw new InventoryError('inventory-invalid');
  return JSON.stringify(input.fields);
}

const view = (db: DatabaseSync, uid: string) =>
  listCategories(db).find((item) => item.uid === uid)!;

export function createCategory(
  db: DatabaseSync,
  input: InventoryCategoryInput,
  options: { uid?: string; now?: number } = {},
) {
  return atomically(db, () => {
    // Only a starter category may go unnamed, because its name is translated.
    if (!input.name) throw new InventoryError('inventory-invalid');
    requireRoom(db, categories, INVENTORY_LIMITS.categories);
    requireFreeName(db, input.name);
    const uid = options.uid ?? newUid();
    const now = options.now ?? Date.now();
    syncDatabase(db)
      .insert(categories)
      .values({
        uid,
        name: input.name,
        kind: input.kind,
        fields: distinctFields(input),
        createdAt: now,
        updatedAt: now,
      })
      .run();
    return view(db, uid);
  });
}

export function updateCategory(
  db: DatabaseSync,
  uid: string,
  input: InventoryCategoryInput & { version: number },
) {
  return atomically(db, () => {
    const row = categoryRow(db, uid);
    requireVersion(row.version, input.version);
    if (input.kind !== row.kind) throw new InventoryError('inventory-category-kind');
    if (!input.name && !row.key) throw new InventoryError('inventory-invalid');
    requireFreeName(db, input.name, uid);
    syncDatabase(db)
      .update(categories)
      .set({
        name: input.name,
        fields: distinctFields(input),
        version: row.version + 1,
        updatedAt: Date.now(),
      })
      .where(eq(categories.id, row.id))
      .run();
    return view(db, uid);
  });
}

export function removeCategory(db: DatabaseSync, uid: string) {
  atomically(db, () => {
    const row = categoryRow(db, uid);
    const used = syncDatabase(db)
      .select({ id: inventoryAssets.id })
      .from(inventoryAssets)
      .where(eq(inventoryAssets.categoryId, row.id))
      .get();
    if (used) throw new InventoryError('inventory-category-in-use');
    syncDatabase(db).delete(categories).where(eq(categories.id, row.id)).run();
  });
}
