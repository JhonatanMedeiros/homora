/**
 * Wi-Fi per access point, from the last reading of each source: the counts it reported and the
 * wireless clients that reading listed. A client missing from it is not shown, and nothing is said
 * about where it went.
 */
import type { DatabaseSync } from 'node:sqlite';
import { and, eq, isNull } from 'drizzle-orm';
import type { ResponseOf, networkWifiRoutes } from '@homora/contracts';
import {
  inventoryAssets,
  inventoryDevices,
  inventoryDeviceSightings,
  syncDatabase,
} from '@homora/db';
import { deviceTypes } from './access-points.js';
import { listDeviceSources, type Collects } from './device-sources.js';
import { readSightings } from './sighting-status.js';

const sightings = inventoryDeviceSightings;

export function listWifi(
  db: DatabaseSync,
  collects: Collects,
  now = Date.now(),
): ResponseOf<typeof networkWifiRoutes.list> {
  const { sources } = listDeviceSources(db, collects, now);
  const types = deviceTypes(db);
  const assets = new Map(
    syncDatabase(db)
      .select({
        id: inventoryAssets.id,
        uid: inventoryAssets.uid,
        name: inventoryAssets.name,
        icon: inventoryDevices.icon,
      })
      .from(inventoryAssets)
      .leftJoin(inventoryDevices, eq(inventoryDevices.assetId, inventoryAssets.id))
      .all()
      .map((row) => [
        row.id,
        {
          uid: row.uid,
          name: row.name,
          icon: row.icon ?? '',
          deviceType: types.get(row.id) ?? null,
        },
      ]),
  );
  const accessPointKeys = new Map(
    syncDatabase(db)
      .select({ id: sightings.id, key: sightings.accessPointKey })
      .from(sightings)
      .where(isNull(sightings.endedAt))
      .all()
      .map((row) => [row.id, row.key]),
  );
  return {
    sources: sources.map((source) => {
      const observedAt = source.collection?.reading?.observedAt;
      const listed =
        observedAt === undefined
          ? []
          : readSightings(
              db,
              now,
              and(eq(sightings.connectionId, source.connectionId), isNull(sightings.endedAt)),
            ).filter(
              (item) => item.lastSeenAt === observedAt && item.linkType === 'wifi' && item.presence,
            );
      return Object.assign(source, {
        clients: listed.map((item) => ({
          id: item.id,
          accessPointId: accessPointKeys.get(item.id) ?? null,
          hostname: item.hostname,
          address: item.address,
          mac: item.mac,
          band: item.band,
          signalDbm: item.signalDbm,
          signalPercent: item.signalPercent,
          device: (item.assetId === null ? null : assets.get(item.assetId)) ?? null,
        })),
      });
    }),
  };
}
