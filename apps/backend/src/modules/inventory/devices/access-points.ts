/**
 * What the access points a person said are records add to those records: what a controller reports
 * of them now, and the kind of thing they are.
 */
import type { DatabaseSync } from 'node:sqlite';
import { and, eq, isNotNull, isNull } from 'drizzle-orm';
import {
  integrationInstances,
  inventoryAssets,
  inventoryCategories,
  inventoryDeviceSources,
  inventoryTopologyLinks,
  syncDatabase,
} from '@homora/db';
import { recordedDeviceType, type DeviceType } from '@homora/shared';
import { collectionView } from './collection-report.js';

export type ReportedPoint = {
  source: { connectionId: number; name: string };
  connected: boolean;
  at: number;
};

/**
 * What consented controllers say now of the access points a person said are records. An old or
 * failed reading, one that does not list the point, and any state other than connected or
 * disconnected say nothing.
 */
export function accessPointReports(db: DatabaseSync, now: number) {
  const found = syncDatabase(db)
    .select({
      assetId: inventoryTopologyLinks.assetId,
      key: inventoryTopologyLinks.accessPointKey,
      connectionId: inventoryDeviceSources.connectionId,
      name: integrationInstances.name,
      collection: inventoryDeviceSources.collection,
    })
    .from(inventoryTopologyLinks)
    .innerJoin(
      inventoryDeviceSources,
      and(
        eq(inventoryDeviceSources.connectionId, inventoryTopologyLinks.connectionId),
        eq(inventoryDeviceSources.individual, true),
      ),
    )
    .innerJoin(
      integrationInstances,
      eq(integrationInstances.id, inventoryDeviceSources.connectionId),
    )
    .where(isNull(inventoryTopologyLinks.endedAt))
    .all()
    .flatMap(({ assetId, key, connectionId, name, collection }) => {
      const view = collectionView(collection, now);
      if (!view?.current || view.failure) return [];
      const reading = view.reading!;
      const state = reading.accessPoints.find((point) => point.id === key)?.state;
      if (state !== 'connected' && state !== 'disconnected') return [];
      const report = {
        source: { connectionId, name },
        connected: state === 'connected',
        at: reading.observedAt,
      };
      return [{ assetId, report }];
    });
  const map = new Map<number, ReportedPoint[]>();
  for (const { assetId, report } of found) map.set(assetId, [...(map.get(assetId) ?? []), report]);
  return map;
}

/** What each record says it is, by row id, from its category or the access point it was named. */
export function deviceTypes(db: DatabaseSync): ReadonlyMap<number, DeviceType | null> {
  // A person's statement, so it holds whether or not the controller is answering now.
  const points = new Set(
    syncDatabase(db)
      .select({ assetId: inventoryTopologyLinks.assetId })
      .from(inventoryTopologyLinks)
      .where(
        and(
          isNotNull(inventoryTopologyLinks.accessPointKey),
          isNull(inventoryTopologyLinks.endedAt),
        ),
      )
      .all()
      .map((row) => row.assetId),
  );
  return new Map(
    syncDatabase(db)
      .select({ id: inventoryAssets.id, category: inventoryCategories.key })
      .from(inventoryAssets)
      .innerJoin(inventoryCategories, eq(inventoryCategories.id, inventoryAssets.categoryId))
      .all()
      .map((row) => [row.id, recordedDeviceType(row.category, points.has(row.id))]),
  );
}
