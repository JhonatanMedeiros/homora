import type { DatabaseSync } from 'node:sqlite';
import { desc, eq, inArray } from 'drizzle-orm';
import type { AssetHistory, MaintenanceInput, MaintenanceRecord } from '@homora/contracts';
import {
  inventoryAssets,
  inventoryMaintenance,
  inventoryMaintenanceParts,
  syncDatabase,
} from '@homora/db';
import { INVENTORY_LIMITS } from '@homora/shared';
import { atomically } from '../../../core/atomically.js';
import { getAsset } from '../assets/index.js';
import { InventoryError } from '../errors.js';
import { installationHistory } from './installations.js';
import { assetRow, requireVersion, type AssetRow } from '../lookups.js';

const records = inventoryMaintenance;
const parts = inventoryMaintenanceParts;

function partsOf(db: DatabaseSync, ids: number[]) {
  const found = syncDatabase(db)
    .select({
      maintenanceId: parts.maintenanceId,
      label: parts.label,
      uid: inventoryAssets.uid,
      name: inventoryAssets.name,
    })
    .from(parts)
    .leftJoin(inventoryAssets, eq(inventoryAssets.id, parts.assetId))
    .where(inArray(parts.maintenanceId, ids))
    .orderBy(parts.id)
    .all();
  return (id: number) =>
    found
      .filter((part) => part.maintenanceId === id)
      .map((part) => ({ uid: part.uid, name: part.name ?? part.label }));
}

export function maintenanceOf(db: DatabaseSync, assetId: number): MaintenanceRecord[] {
  const rows = syncDatabase(db)
    .select()
    .from(records)
    .where(eq(records.assetId, assetId))
    .orderBy(desc(records.performedOn), desc(records.id))
    .all();
  const listed = partsOf(
    db,
    rows.map((row) => row.id),
  );
  return rows.map((row) => ({
    id: row.id,
    performedOn: row.performedOn,
    summary: row.summary,
    details: row.details,
    nextReview: row.nextReview,
    parts: listed(row.id),
  }));
}

export function assetHistory(db: DatabaseSync, uid: string): AssetHistory {
  const row = assetRow(db, uid);
  return {
    installations: installationHistory(db, row.id),
    maintenance: maintenanceOf(db, row.id),
  };
}

function schedule(db: DatabaseSync, row: AssetRow, nextReview: string | null) {
  syncDatabase(db)
    .update(inventoryAssets)
    .set({ nextReview, version: row.version + 1, updatedAt: Date.now() })
    .where(eq(inventoryAssets.id, row.id))
    .run();
}

export function scheduleReview(
  db: DatabaseSync,
  uid: string,
  input: { version: number; nextReview: string | null },
) {
  return atomically(db, () => {
    const row = assetRow(db, uid);
    requireVersion(row.version, input.version);
    if (row.archivedAt !== null) throw new InventoryError('inventory-archived');
    schedule(db, row, input.nextReview);
    return getAsset(db, uid);
  });
}

export function addMaintenance(
  db: DatabaseSync,
  uid: string,
  input: MaintenanceInput,
  author: string,
) {
  return atomically(db, () => {
    const store = syncDatabase(db);
    const row = assetRow(db, uid);
    if (row.archivedAt !== null) throw new InventoryError('inventory-archived');
    const held = store.select({ id: records.id }).from(records).where(eq(records.assetId, row.id));
    if (held.all().length >= INVENTORY_LIMITS.maintenancePerAsset)
      throw new InventoryError('inventory-limit');
    const now = Date.now();
    const { partUids, otherParts, ...fields } = input;
    const created = store
      .insert(records)
      .values({ ...fields, assetId: row.id, author, createdAt: now, updatedAt: now })
      .returning({ id: records.id })
      .get();
    const replaced = [
      ...partUids.map((partUid) => {
        const part = assetRow(db, partUid);
        return { assetId: part.id, label: part.name };
      }),
      ...otherParts.map((label) => ({ assetId: null, label })),
    ];
    for (const part of replaced)
      store
        .insert(parts)
        .values({ ...part, maintenanceId: created.id })
        .run();
    schedule(db, row, input.nextReview);
    return assetHistory(db, uid);
  });
}

export function removeMaintenance(db: DatabaseSync, id: number) {
  const removed = syncDatabase(db)
    .delete(records)
    .where(eq(records.id, id))
    .returning({ id: records.id })
    .all();
  if (removed.length === 0) throw new InventoryError('inventory-not-found');
}
