/** Row ids to the opaque ids a file names things by. */
import type { DatabaseSync } from 'node:sqlite';
import { inventoryAssets, inventoryRacks, monitors, services, syncDatabase } from '@homora/db';
import { eq } from 'drizzle-orm';

export function assetUids(db: DatabaseSync) {
  return new Map(
    syncDatabase(db)
      .select({ id: inventoryAssets.id, uid: inventoryAssets.uid })
      .from(inventoryAssets)
      .all()
      .map((row) => [row.id, row.uid]),
  );
}

export function rackUids(db: DatabaseSync) {
  return new Map(
    syncDatabase(db)
      .select({ id: inventoryRacks.id, uid: inventoryRacks.uid })
      .from(inventoryRacks)
      .all()
      .map((row) => [row.id, row.uid]),
  );
}

/** A monitor as another installation could recognise it: its name and its card's address. */
export function monitorRefs(db: DatabaseSync) {
  return new Map(
    syncDatabase(db)
      .select({ id: monitors.id, name: monitors.name, url: services.url })
      .from(monitors)
      .leftJoin(services, eq(services.id, monitors.id))
      .all()
      .map(({ id, name, url }) => [id, { name, url }]),
  );
}
