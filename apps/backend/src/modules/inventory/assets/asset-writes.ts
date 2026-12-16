import type { DatabaseSync } from 'node:sqlite';
import { eq } from 'drizzle-orm';
import type { AssetInput } from '@homora/contracts';
import { inventoryAssets, syncDatabase } from '@homora/db';
import { currencyDigits, INVENTORY_LIMITS, isCurrencyCode, toMinorUnits } from '@homora/shared';
import { atomically } from '../../../core/atomically.js';
import { getAsset } from './asset-queries.js';
import { serverToday } from './asset-views.js';
import { InventoryError } from '../errors.js';
import {
  assetRow,
  categoryRow,
  locationRow,
  newUid,
  requireRoom,
  requireVersion,
} from '../lookups.js';
import { startStoppage } from '../history/index.js';

const assets = inventoryAssets;

function money(input: Pick<AssetInput, 'amount' | 'currency'>) {
  const { amount, currency } = input;
  if (currency !== null && !isCurrencyCode(currency)) throw new InventoryError('inventory-invalid');
  if (amount === null) return { amountMinor: null, currency };
  const minor = currency ? toMinorUnits(amount, currencyDigits(currency)) : null;
  if (minor === null) throw new InventoryError('inventory-invalid');
  return { amountMinor: minor, currency };
}

/** The columns a record's own fields fill; relations are changed by their own operations. */
function columns(db: DatabaseSync, input: AssetInput) {
  const category = categoryRow(db, input.categoryUid);
  if (new Set(input.specs.map((spec) => spec.key)).size !== input.specs.length)
    throw new InventoryError('inventory-invalid');
  const { categoryUid: _, amount: __, currency: ___, locationUid, specs, ...plain } = input;
  return {
    category,
    values: {
      ...plain,
      ...money(input),
      categoryId: category.id,
      locationId: locationUid ? locationRow(db, locationUid).id : null,
      specs: JSON.stringify(specs),
    },
  };
}

export function insertAsset(
  db: DatabaseSync,
  input: AssetInput,
  options: { uid?: string; now?: number } = {},
) {
  return atomically(db, () => {
    requireRoom(db, assets, INVENTORY_LIMITS.assets);
    const { category, values } = columns(db, input);
    const uid = options.uid ?? newUid();
    const now = options.now ?? Date.now();
    const endedOn = input.lifecycle === 'retired' ? serverToday() : null;
    const row = syncDatabase(db)
      .insert(assets)
      .values({
        ...values,
        uid,
        kind: category.kind,
        endedOn,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: assets.id })
      .get();
    if (endedOn) startStoppage(db, row.id, endedOn, now);
    return { id: row.id, uid };
  });
}

export function createAsset(db: DatabaseSync, input: AssetInput) {
  return getAsset(db, insertAsset(db, input).uid);
}

export function updateAsset(
  db: DatabaseSync,
  uid: string,
  input: AssetInput & { version: number },
) {
  return atomically(db, () => {
    const row = assetRow(db, uid);
    requireVersion(row.version, input.version);
    if (row.archivedAt !== null) throw new InventoryError('inventory-archived');
    const { version: _, ...fields } = input;
    const { category, values } = columns(db, fields);
    if (category.kind !== row.kind) throw new InventoryError('inventory-category-kind');
    // Retiring releases rack units and addresses, so it has a preview of its own.
    if ((row.lifecycle === 'retired') !== (input.lifecycle === 'retired'))
      throw new InventoryError('inventory-invalid');
    syncDatabase(db)
      .update(assets)
      .set({ ...values, version: row.version + 1, updatedAt: Date.now() })
      .where(eq(assets.id, row.id))
      .run();
    return getAsset(db, uid);
  });
}

export function duplicateAsset(db: DatabaseSync, uid: string, name: string) {
  return atomically(db, () => {
    const source = assetRow(db, uid);
    requireRoom(db, assets, INVENTORY_LIMITS.assets);
    const copy = newUid();
    const now = Date.now();
    syncDatabase(db)
      .insert(assets)
      .values({
        uid: copy,
        name,
        kind: source.kind,
        categoryId: source.categoryId,
        manufacturer: source.manufacturer,
        model: source.model,
        specs: source.specs,
        createdAt: now,
        updatedAt: now,
      })
      .run();
    return getAsset(db, copy);
  });
}

/** The few fields a reviewed agent proposal may change; everything else is left as it is. */
export function reviseAsset(
  db: DatabaseSync,
  uid: string,
  changes: {
    name?: string;
    categoryUid?: string;
    manufacturer?: string;
    model?: string;
    lifecycle?: 'planned' | 'active' | 'repair';
  },
) {
  return atomically(db, () => {
    const row = assetRow(db, uid);
    // An archived record is answered like one that does not exist.
    if (row.archivedAt !== null) throw new InventoryError('inventory-not-found');
    if (changes.lifecycle && row.lifecycle === 'retired')
      throw new InventoryError('inventory-invalid');
    const { categoryUid, ...fields } = changes;
    const category = categoryUid ? categoryRow(db, categoryUid) : null;
    if (category && category.kind !== row.kind) throw new InventoryError('inventory-category-kind');
    syncDatabase(db)
      .update(assets)
      .set({
        ...fields,
        ...(category ? { categoryId: category.id } : {}),
        version: row.version + 1,
        updatedAt: Date.now(),
      })
      .where(eq(assets.id, row.id))
      .run();
    return row.id;
  });
}
