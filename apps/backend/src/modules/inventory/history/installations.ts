/**
 * Which device holds which part, and since when. One operation installs, takes out or transfers a
 * part, so history and current state can never disagree.
 */
import type { DatabaseSync } from 'node:sqlite';
import { and, desc, eq, isNotNull, isNull, or } from 'drizzle-orm';
import type { Installation, MoveInput } from '@homora/contracts';
import { inventoryAssets, inventoryInstallations, syncDatabase } from '@homora/db';
import { addDays } from '@homora/shared';
import { atomically } from '../../../core/atomically.js';
import { getAsset } from '../assets/index.js';
import { serverToday } from '../assets/index.js';
import { InventoryError } from '../errors.js';
import { assetRow, requireVersion, type AssetRow } from '../lookups.js';

const installs = inventoryInstallations;

export function activeInstallation(db: DatabaseSync, componentId: number) {
  return syncDatabase(db)
    .select()
    .from(installs)
    .where(and(eq(installs.componentId, componentId), isNull(installs.removedOn)))
    .get();
}

export function closeInstallation(db: DatabaseSync, id: number, on: string) {
  syncDatabase(db).update(installs).set({ removedOn: on }).where(eq(installs.id, id)).run();
}

export function slotTaken(db: DatabaseSync, hostId: number, slot: string, componentId: number) {
  if (!slot) return false;
  const holder = syncDatabase(db)
    .select({ componentId: installs.componentId })
    .from(installs)
    .where(and(eq(installs.hostId, hostId), eq(installs.slot, slot), isNull(installs.removedOn)))
    .get();
  return holder !== undefined && holder.componentId !== componentId;
}

/** An effective date may be backdated, but not into the future or before what already happened. */
function requireDate(db: DatabaseSync, componentId: number, on: string) {
  // A day of grace: the person's calendar can be ahead of the server's.
  if (on > addDays(serverToday(), 1)) throw new InventoryError('inventory-date-order');
  const last = syncDatabase(db)
    .select()
    .from(installs)
    .where(eq(installs.componentId, componentId))
    .orderBy(desc(installs.id))
    .get();
  if (last && on < (last.removedOn ?? last.installedOn))
    throw new InventoryError('inventory-date-order');
}

/** A part cannot end up inside itself, however long the chain of hosts. */
export function requireNoCycle(db: DatabaseSync, component: AssetRow, host: AssetRow) {
  let current: number | null = host.id;
  for (let depth = 0; current !== null && depth < 32; depth++) {
    if (current === component.id) throw new InventoryError('inventory-cycle');
    current = activeInstallation(db, current)?.hostId ?? null;
  }
}

function requireUsable(row: AssetRow) {
  if (row.archivedAt !== null) throw new InventoryError('inventory-archived');
  if (row.lifecycle === 'retired') throw new InventoryError('inventory-invalid-target');
}

export function insertInstallation(
  db: DatabaseSync,
  component: AssetRow,
  host: AssetRow,
  input: { slot: string; note: string; on: string },
) {
  if (slotTaken(db, host.id, input.slot, component.id))
    throw new InventoryError('inventory-slot-taken');
  syncDatabase(db)
    .insert(installs)
    .values({
      componentId: component.id,
      componentName: component.name,
      hostId: host.id,
      hostName: host.name,
      slot: input.slot,
      note: input.note,
      installedOn: input.on,
      createdAt: Date.now(),
    })
    .run();
}

/** Takes the replaced part out and hands its slot to the replacement. */
function takeOut(db: DatabaseSync, uid: string, host: AssetRow, on: string) {
  const replaced = assetRow(db, uid);
  const current = activeInstallation(db, replaced.id);
  if (current?.hostId !== host.id) throw new InventoryError('inventory-not-installed');
  requireDate(db, replaced.id, on);
  closeInstallation(db, current.id, on);
  bump(db, replaced);
  return current.slot;
}

function bump(db: DatabaseSync, row: AssetRow) {
  syncDatabase(db)
    .update(inventoryAssets)
    .set({ version: row.version + 1, updatedAt: Date.now() })
    .where(eq(inventoryAssets.id, row.id))
    .run();
}

export function movePart(db: DatabaseSync, uid: string, input: MoveInput) {
  return atomically(db, () => {
    const component = assetRow(db, uid);
    requireVersion(component.version, input.version);
    if (component.kind !== 'component') throw new InventoryError('inventory-invalid-target');
    if (component.archivedAt !== null) throw new InventoryError('inventory-archived');
    const current = activeInstallation(db, component.id);
    requireDate(db, component.id, input.on);
    if (input.hostUid === null) {
      if (!current) throw new InventoryError('inventory-not-installed');
      closeInstallation(db, current.id, input.on);
    } else {
      requireUsable(component);
      const host = assetRow(db, input.hostUid);
      requireUsable(host);
      requireNoCycle(db, component, host);
      const freed = input.replacesUid ? takeOut(db, input.replacesUid, host, input.on) : '';
      const slot = input.slot || freed;
      if (current?.hostId === host.id && current.slot === slot)
        throw new InventoryError('inventory-installed');
      if (current) closeInstallation(db, current.id, input.on);
      insertInstallation(db, component, host, { slot, note: input.note, on: input.on });
    }
    bump(db, component);
    return getAsset(db, uid);
  });
}

/** Every stay this record took part in, as the part or as the device, newest first. */
export function installationHistory(db: DatabaseSync, assetId: number): Installation[] {
  const store = syncDatabase(db);
  const uids = new Map(
    store
      .select({ id: inventoryAssets.id, uid: inventoryAssets.uid, name: inventoryAssets.name })
      .from(inventoryAssets)
      .where(isNotNull(inventoryAssets.id))
      .all()
      .map((row) => [row.id, row]),
  );
  // A live record shows its current name; a deleted one the name it had then.
  const side = (id: number | null, name: string) => {
    const found = id === null ? undefined : uids.get(id);
    return { uid: found?.uid ?? null, name: found?.name ?? name };
  };
  return store
    .select()
    .from(installs)
    .where(or(eq(installs.componentId, assetId), eq(installs.hostId, assetId)))
    .orderBy(desc(installs.installedOn), desc(installs.id))
    .all()
    .map((row) => ({
      id: row.id,
      component: side(row.componentId, row.componentName),
      host: side(row.hostId, row.hostName),
      slot: row.slot,
      note: row.note,
      installedOn: row.installedOn,
      removedOn: row.removedOn,
    }));
}
