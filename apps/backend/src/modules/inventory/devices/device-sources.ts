/** Consent to collect individual devices, one connection at a time, and what that collected. */
import type { DatabaseSync } from 'node:sqlite';
import { and, eq, isNull, sql } from 'drizzle-orm';
import type { DeviceSource } from '@homora/contracts';
import {
  integrationInstances,
  inventoryDeviceSightings,
  inventoryDeviceSources,
  syncDatabase,
} from '@homora/db';
import { atomically } from '../../../core/atomically.js';
import { InventoryError } from '../errors.js';
import { eraseClientTraffic } from './client-traffic.js';
import { collectionView } from './collection-report.js';
import { eraseNetworkEvents } from './event-recording.js';
import { purgeSightings } from './sightings.js';
import { readSightings, sightingView } from './sighting-status.js';

const sources = inventoryDeviceSources;
const sightings = inventoryDeviceSightings;

/** Whether this version can collect individual devices from a kind of connection. */
export type Collects = (connectionType: string) => boolean;

export function listDeviceSources(db: DatabaseSync, collects: Collects, now = Date.now()) {
  purgeSightings(db, now);
  const store = syncDatabase(db);
  const policies = new Map(
    store
      .select()
      .from(sources)
      .all()
      .map((row) => [row.connectionId, row]),
  );
  const records = new Map(
    store
      .select({ connectionId: sightings.connectionId, n: sql<number>`count(*)` })
      .from(sightings)
      .groupBy(sightings.connectionId)
      .all()
      .map((row) => [row.connectionId, row.n]),
  );
  const listed = store
    .select()
    .from(integrationInstances)
    .orderBy(integrationInstances.name, integrationInstances.id)
    .all()
    .flatMap((connection): DeviceSource[] => {
      const able = collects(connection.type);
      const policy = policies.get(connection.id);
      const held = records.get(connection.id) ?? 0;
      if (!able && !policy && held === 0) return [];
      return [
        {
          connectionId: connection.id,
          name: connection.name,
          provider: connection.type,
          collects: able,
          individual: policy?.individual ?? false,
          records: held,
          collection: policy?.individual ? collectionView(policy.collection, now) : null,
        },
      ];
    });
  const unlinked = readSightings(db, now, and(isNull(sightings.assetId), isNull(sightings.endedAt)))
    .filter((item) => item.status === 'current' || item.status === 'expired')
    .map((item) => sightingView(item));
  unlinked.reverse();
  return { sources: listed, unlinked };
}

export function setDeviceSource(
  db: DatabaseSync,
  collects: Collects,
  connectionId: number,
  input: { individual: boolean; erase: boolean },
  now = Date.now(),
) {
  atomically(db, () => {
    const store = syncDatabase(db);
    const connection = store
      .select()
      .from(integrationInstances)
      .where(eq(integrationInstances.id, connectionId))
      .get();
    if (!connection) throw new InventoryError('inventory-not-found');
    // Turning collection off and erasing always work; turning it on needs something to collect.
    if (input.individual && !collects(connection.type))
      throw new InventoryError('inventory-invalid');
    const values = {
      individual: input.individual,
      consentedAt: input.individual ? now : null,
      // What the last collection found goes with the consent and with an erasure.
      ...(input.individual && !input.erase ? {} : { collection: null }),
    };
    store
      .insert(sources)
      .values({ connectionId, ...values })
      .onConflictDoUpdate({ target: sources.connectionId, set: values })
      .run();
    // Usage history goes with the consent; who was seen stays until erased or expired.
    if (!input.individual || input.erase) {
      eraseClientTraffic(db, connectionId);
      eraseNetworkEvents(db, connectionId);
    }
    if (input.erase) store.delete(sightings).where(eq(sightings.connectionId, connectionId)).run();
  });
}

/** An edited connection may point somewhere else: consent is asked again, identities do not carry. */
export function resetDeviceSource(db: DatabaseSync, connectionId: number) {
  // One decision: stopped halfway, the old consent must not outlive what it collected.
  atomically(db, () => {
    eraseClientTraffic(db, connectionId);
    eraseNetworkEvents(db, connectionId);
    syncDatabase(db)
      .update(sources)
      .set({
        individual: false,
        consentedAt: null,
        collection: null,
        generation: sql`${sources.generation} + 1`,
      })
      .where(eq(sources.connectionId, connectionId))
      .run();
  });
}

/** A restored database never resumes collecting on the strength of an old answer. */
export function withdrawAllConsent(db: DatabaseSync) {
  eraseClientTraffic(db);
  eraseNetworkEvents(db);
  syncDatabase(db)
    .update(sources)
    .set({ individual: false, consentedAt: null, collection: null })
    .run();
}
