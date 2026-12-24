/**
 * Which monitors a person associated with a record. One of them may stand for its availability; no
 * link means no observation, and an outage of one service says nothing about the hardware.
 */
import type { DatabaseSync } from 'node:sqlite';
import { asc, eq, isNull } from 'drizzle-orm';
import type { AssetAvailability, AssetMonitor } from '@homora/contracts';
import {
  inventoryAssets,
  inventoryMonitorLinks,
  monitors,
  services,
  syncDatabase,
} from '@homora/db';
import { INVENTORY_LIMITS } from '@homora/shared';
import { atomically } from '../../core/atomically.js';
import { InventoryError } from './errors.js';
import { assetRow, requireVersion } from './lookups.js';

const links = inventoryMonitorLinks;

export type MonitorState = Pick<AssetMonitor, 'status' | 'stale' | 'checkedAt'>;
/** The live state of every monitor, by id. */
export type MonitorStates = () => ReadonlyMap<number, MonitorState>;

const UNKNOWN: MonitorState = { status: 'unknown', stale: false, checkedAt: null };
const stateOf = (states: ReadonlyMap<number, MonitorState>, id: number) =>
  states.get(id) ?? UNKNOWN;

export function monitorChoices(db: DatabaseSync) {
  return syncDatabase(db)
    .select({ id: monitors.id, name: monitors.name, card: services.id })
    .from(monitors)
    .leftJoin(services, eq(services.id, monitors.id))
    .orderBy(monitors.name, monitors.id)
    .all()
    .map((row) => ({
      id: row.id,
      name: row.name,
      kind: row.card === null ? ('probe' as const) : ('service' as const),
    }));
}

export function assetMonitors(db: DatabaseSync, uid: string, states: MonitorStates) {
  const asset = assetRow(db, uid);
  const current = states();
  return syncDatabase(db)
    .select({
      monitorId: links.monitorId,
      primary: links.isPrimary,
      name: monitors.name,
      card: services.id,
    })
    .from(links)
    .innerJoin(monitors, eq(monitors.id, links.monitorId))
    .leftJoin(services, eq(services.id, monitors.id))
    .where(eq(links.assetId, asset.id))
    .orderBy(monitors.name, monitors.id)
    .all()
    .map((row): AssetMonitor => {
      const { status, stale, checkedAt } = stateOf(current, row.monitorId);
      return {
        monitorId: row.monitorId,
        name: row.name,
        kind: row.card === null ? 'probe' : 'service',
        primary: row.primary,
        status,
        stale,
        checkedAt,
      };
    });
}

export function setAssetMonitors(
  db: DatabaseSync,
  uid: string,
  input: { version: number; links: readonly { monitorId: number; primary: boolean }[] },
  now = Date.now(),
) {
  atomically(db, () => {
    const store = syncDatabase(db);
    const asset = assetRow(db, uid);
    requireVersion(asset.version, input.version);
    if (asset.archivedAt !== null) throw new InventoryError('inventory-archived');
    if (
      new Set(input.links.map((link) => link.monitorId)).size !== input.links.length ||
      input.links.filter((link) => link.primary).length > 1
    )
      throw new InventoryError('inventory-invalid');
    // What stays keeps its dates: saving the list again does not record a link again.
    const held = new Map(
      store
        .select()
        .from(links)
        .where(eq(links.assetId, asset.id))
        .all()
        .map((row) => [row.monitorId, row]),
    );
    store.delete(links).where(eq(links.assetId, asset.id)).run();
    for (const link of input.links) {
      const found = store.select().from(monitors).where(eq(monitors.id, link.monitorId)).get();
      if (!found) throw new InventoryError('service-not-found');
      const kept = held.get(link.monitorId);
      store
        .insert(links)
        .values({
          assetId: asset.id,
          monitorId: link.monitorId,
          isPrimary: link.primary,
          linkedAt: kept ? kept.linkedAt : now,
          primarySince: link.primary ? (kept?.isPrimary ? kept.primarySince : now) : null,
        })
        .run();
    }
    store
      .update(inventoryAssets)
      .set({ version: asset.version + 1, updatedAt: now })
      .where(eq(inventoryAssets.id, asset.id))
      .run();
  });
}

/** The records that have an availability indicator, with what it reads now. */
export function assetAvailability(db: DatabaseSync, states: MonitorStates): AssetAvailability[] {
  const current = states();
  return syncDatabase(db)
    .select({ assetUid: inventoryAssets.uid, id: monitors.id, monitorName: monitors.name })
    .from(links)
    .innerJoin(inventoryAssets, eq(inventoryAssets.id, links.assetId))
    .innerJoin(monitors, eq(monitors.id, links.monitorId))
    .where(eq(links.isPrimary, true))
    .all()
    .map((row) => {
      const { status, stale, checkedAt } = stateOf(current, row.id);
      return { assetUid: row.assetUid, monitorName: row.monitorName, status, stale, checkedAt };
    });
}

/** The other side of every association, for the screens that list monitors. */
export function monitorEquipment(db: DatabaseSync) {
  return syncDatabase(db)
    .select({
      monitorId: links.monitorId,
      assetUid: inventoryAssets.uid,
      assetName: inventoryAssets.name,
    })
    .from(links)
    .innerJoin(inventoryAssets, eq(inventoryAssets.id, links.assetId))
    .where(isNull(inventoryAssets.archivedAt))
    .orderBy(asc(inventoryAssets.name))
    .all();
}

/** Associates one more monitor, or changes whether it stands for the record's availability. */
export function linkMonitor(
  db: DatabaseSync,
  uid: string,
  input: { monitorId: number; primary: boolean },
) {
  return atomically(db, () => {
    const asset = assetRow(db, uid);
    if (asset.archivedAt !== null) throw new InventoryError('inventory-not-found');
    const held = syncDatabase(db).select().from(links).where(eq(links.assetId, asset.id)).all();
    const others = held
      .filter((link) => link.monitorId !== input.monitorId)
      .map((link) => ({
        monitorId: link.monitorId,
        primary: link.isPrimary && !input.primary,
      }));
    if (others.length >= INVENTORY_LIMITS.monitorLinks) throw new InventoryError('inventory-limit');
    setAssetMonitors(db, uid, { version: asset.version, links: [...others, input] });
    return asset.id;
  });
}
