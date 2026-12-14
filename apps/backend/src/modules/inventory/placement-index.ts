/**
 * Where each asset physically is. An installed part is where its host is, and equipment in a rack
 * is where the rack is; the location written on the record applies only when neither holds.
 */
import type { DatabaseSync } from 'node:sqlite';
import { eq, isNull } from 'drizzle-orm';
import {
  inventoryAssets,
  inventoryInstallations,
  inventoryPlacements,
  inventoryRacks,
  syncDatabase,
} from '@homora/db';

export function placementIndex(db: DatabaseSync) {
  const store = syncDatabase(db);
  const assets = new Map(
    store
      .select({
        id: inventoryAssets.id,
        uid: inventoryAssets.uid,
        name: inventoryAssets.name,
        locationId: inventoryAssets.locationId,
      })
      .from(inventoryAssets)
      .all()
      .map((row) => [row.id, row]),
  );
  const hosts = new Map(
    store
      .select({
        componentId: inventoryInstallations.componentId,
        hostId: inventoryInstallations.hostId,
      })
      .from(inventoryInstallations)
      .where(isNull(inventoryInstallations.removedOn))
      .all()
      .map((row) => [row.componentId, row.hostId]),
  );
  const racks = new Map(
    store
      .select({
        assetId: inventoryPlacements.assetId,
        uid: inventoryRacks.uid,
        name: inventoryRacks.name,
        locationId: inventoryRacks.locationId,
        startU: inventoryPlacements.startU,
        heightU: inventoryPlacements.heightU,
      })
      .from(inventoryPlacements)
      .innerJoin(inventoryRacks, eq(inventoryRacks.id, inventoryPlacements.rackId))
      .where(isNull(inventoryPlacements.releasedAt))
      .all()
      .map((row) => [row.assetId, row]),
  );
  /** The outermost host, or the asset itself. Installations cannot form a cycle. */
  const root = (id: number) => {
    let current = id;
    for (let depth = 0; depth < 32; depth++) {
      const host = hosts.get(current);
      if (host === undefined || host === null) break;
      current = host;
    }
    return current;
  };
  return {
    hostOf: (id: number) => {
      const host = hosts.get(id);
      const asset = host ? assets.get(host) : undefined;
      return asset ? { uid: asset.uid, name: asset.name } : null;
    },
    isInstalled: (id: number) => hosts.has(id),
    rackOf: (id: number) => racks.get(root(id)) ?? null,
    locationOf: (id: number) => {
      const top = root(id);
      return racks.get(top)?.locationId ?? assets.get(top)?.locationId ?? null;
    },
  };
}
export type PlacementIndex = ReturnType<typeof placementIndex>;
