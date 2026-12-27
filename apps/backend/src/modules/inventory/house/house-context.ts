/** What the floor plan shows beside what is drawn: the equipment it can name, and measurements. */
import type { DatabaseSync } from 'node:sqlite';
import { asc, eq } from 'drizzle-orm';
import type { HouseContext } from '@homora/contracts';
import { inventoryAssets, inventoryDevices, inventoryLocations, syncDatabase } from '@homora/db';
import { deviceTypes, listWifi, offlineRecords, type Collects } from '../devices/index.js';
import type { MonitorStates } from '../monitor-links.js';

type Unavailable = HouseContext['equipment'][number]['unavailable'];

function equipment(db: DatabaseSync, states: MonitorStates, now: number) {
  const offline = offlineRecords(db, states, now);
  const types = deviceTypes(db);
  return syncDatabase(db)
    .select({
      id: inventoryAssets.id,
      uid: inventoryAssets.uid,
      name: inventoryAssets.name,
      lifecycle: inventoryAssets.lifecycle,
      archivedAt: inventoryAssets.archivedAt,
      icon: inventoryDevices.icon,
    })
    .from(inventoryAssets)
    .leftJoin(inventoryDevices, eq(inventoryDevices.assetId, inventoryAssets.id))
    .where(eq(inventoryAssets.kind, 'equipment'))
    .orderBy(asc(inventoryAssets.name), asc(inventoryAssets.id))
    .all()
    .map((row) => {
      // A planned one is counted: trying a place before buying is what a plan is for.
      let unavailable: Unavailable = null;
      if (row.archivedAt !== null) unavailable = 'archived';
      else if (row.lifecycle === 'retired' || row.lifecycle === 'repair')
        unavailable = row.lifecycle;
      else if (offline(row.id)) unavailable = 'offline';
      return {
        uid: row.uid,
        name: row.name,
        icon: row.icon ?? '',
        deviceType: types.get(row.id) ?? null,
        unavailable,
      };
    });
}

/** Only a current reading that did not fail: an old signal says nothing about a room now. */
function measured(db: DatabaseSync, collects: Collects, now: number): HouseContext['measured'] {
  const places = new Map(
    syncDatabase(db)
      .select({ uid: inventoryAssets.uid, locationUid: inventoryLocations.uid })
      .from(inventoryAssets)
      .innerJoin(inventoryLocations, eq(inventoryLocations.id, inventoryAssets.locationId))
      .all()
      .map((row) => [row.uid, row.locationUid]),
  );
  return listWifi(db, collects, now).sources.flatMap((source) => {
    const collection = source.collection;
    if (!source.individual || !collection?.current || collection.failure) return [];
    const observedAt = collection.reading!.observedAt;
    return source.clients.flatMap((client) => {
      const locationUid = client.device && places.get(client.device.uid);
      if (!client.device || !locationUid || client.signalDbm === null) return [];
      return [
        {
          locationUid,
          deviceUid: client.device.uid,
          name: client.device.name,
          signalDbm: client.signalDbm,
          band: client.band,
          observedAt,
        },
      ];
    });
  });
}

export function houseContext(
  db: DatabaseSync,
  states: MonitorStates,
  collects: Collects,
  now = Date.now(),
): HouseContext {
  return { equipment: equipment(db, states, now), measured: measured(db, collects, now) };
}
