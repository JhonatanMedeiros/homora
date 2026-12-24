/**
 * The one door for a collector. Nothing is written without this connection's consent, an item is
 * recognized only by the source's own id, and an item missing from a batch changes nothing: a
 * reading that was not taken is never an absence.
 */
import type { DatabaseSync } from 'node:sqlite';
import { and, count, eq, isNull, lt, or } from 'drizzle-orm';
import { z } from 'zod';
import { inventoryUid } from '@homora/contracts';
import {
  inventoryDeviceSightings,
  inventoryDeviceSources,
  inventoryNetworks,
  syncDatabase,
} from '@homora/db';
import {
  DEVICE_BANDS,
  DEVICE_LIMITS,
  DEVICE_LINK_TYPES,
  formatIp,
  ipKey,
  normalizeMac,
  parseIp,
} from '@homora/shared';
import { atomically } from '../../../core/atomically.js';
import { InventoryError } from '../errors.js';
import { assetRow } from '../lookups.js';
import { purgeClientTraffic } from './client-traffic.js';
import { deviceProfile } from './device-writes.js';

const sightings = inventoryDeviceSightings;
const sources = inventoryDeviceSources;

/** A normalized reading from an adapter. An unreadable field is dropped, not guessed. */
const sighting = z.strictObject({
  externalId: z.string().min(1).max(200),
  networkUid: inventoryUid.nullable().default(null),
  address: z.string().max(45).nullable().default(null),
  mac: z.string().max(17).nullable().default(null),
  hostname: z.string().max(253).nullable().default(null),
  linkType: z.enum(DEVICE_LINK_TYPES).default('unknown'),
  presence: z.boolean(),
  accessPointKey: z.string().min(1).max(64).nullable().default(null),
  accessPointName: z.string().max(128).nullable().default(null),
  band: z.enum(DEVICE_BANDS).nullable().default(null),
  signalDbm: z.number().int().min(-127).max(0).nullable().default(null),
  signalPercent: z.number().int().min(0).max(100).nullable().default(null),
});
const batchSchema = z.strictObject({
  connectionId: z.number().int().positive(),
  generation: z.number().int().positive(),
  observedAt: z.number().int().positive(),
  intervalSeconds: z.number().int().positive().max(86_400),
  sightings: z.array(sighting).max(DEVICE_LIMITS.batch),
});
export type SightingBatch = z.input<typeof batchSchema>;

/** A source clock slightly ahead is tolerated; further ahead is not a reading. */
const SKEW_MS = 60_000;

/**
 * Drops history that is no longer current and unlinked items nobody has seen lately. One a person
 * just unlinked has not been judged again yet, so its age counts from that instead.
 */
export function purgeSightings(db: DatabaseSync, now = Date.now()) {
  purgeClientTraffic(db, now);
  const limit = now - DEVICE_LIMITS.historyMs;
  syncDatabase(db)
    .delete(sightings)
    .where(
      or(
        lt(sightings.endedAt, limit),
        and(
          isNull(sightings.assetId),
          lt(sightings.lastSeenAt, limit),
          or(isNull(sightings.unlinkedAt), lt(sightings.unlinkedAt, limit)),
        ),
      ),
    )
    .run();
}

type Reading = z.output<typeof sighting>;

function facts(db: DatabaseSync, reading: Reading) {
  const ip = reading.address ? parseIp(reading.address) : null;
  const network = reading.networkUid
    ? syncDatabase(db)
        .select({ id: inventoryNetworks.id })
        .from(inventoryNetworks)
        .where(eq(inventoryNetworks.uid, reading.networkUid))
        .get()
    : undefined;
  return {
    networkId: network?.id ?? null,
    address: ip ? formatIp(ip) : null,
    addressKey: ip ? ipKey(ip) : null,
    mac: reading.mac ? normalizeMac(reading.mac) : null,
    hostname: reading.hostname?.replaceAll(/\p{Cc}/gu, '').trim() || null,
    linkType: reading.linkType,
    presence: reading.presence,
    accessPointKey: reading.accessPointKey,
    accessPointName: reading.accessPointName?.replaceAll(/\p{Cc}/gu, '').trim() || null,
    band: reading.band,
  };
}
type Facts = Omit<ReturnType<typeof facts>, 'accessPointName'>;
type Held = typeof sightings.$inferSelect;

const unchanged = (held: Held, next: Facts) =>
  (Object.keys(next) as (keyof Facts)[]).every((key) => held[key] === next[key]);

export function recordSightings(db: DatabaseSync, input: SightingBatch, now = Date.now()) {
  const parsed = batchSchema.safeParse(input);
  if (!parsed.success) return { status: 'invalid' } as const;
  const batch = parsed.data;
  const { connectionId, generation, observedAt } = batch;
  if (
    observedAt > now + SKEW_MS ||
    new Set(batch.sightings.map((item) => item.externalId)).size !== batch.sightings.length
  )
    return { status: 'invalid' } as const;

  return atomically(db, () => {
    const store = syncDatabase(db);
    const policy = store.select().from(sources).where(eq(sources.connectionId, connectionId)).get();
    // Asked on every batch: consent withdrawn while a collection was running stores nothing.
    if (!policy?.individual || policy.generation !== generation)
      return { status: 'disabled' } as const;
    purgeSightings(db, now);
    let waiting =
      store
        .select({ n: count() })
        .from(sightings)
        .where(
          and(
            eq(sightings.connectionId, connectionId),
            isNull(sightings.assetId),
            isNull(sightings.endedAt),
          ),
        )
        .get()?.n ?? 0;
    let stored = 0;
    let skipped = 0;
    for (const reading of batch.sightings) {
      let held = store
        .select()
        .from(sightings)
        .where(
          and(
            eq(sightings.connectionId, connectionId),
            eq(sightings.externalId, reading.externalId),
            isNull(sightings.endedAt),
          ),
        )
        .get();
      const end = (row: Held) =>
        store.update(sightings).set({ endedAt: observedAt }).where(eq(sightings.id, row.id)).run();
      // The connection changed since: the same id may now name something else.
      if (held && held.generation !== generation) {
        end(held);
        held = undefined;
      }
      // Repeated or late batches confirm nothing.
      if (held && observedAt <= held.lastSeenAt) continue;
      // Signal moves on every reading, and the access point's name is only the label of its key:
      // the interval keeps the latest of each and is not split by them.
      const { accessPointName, ...next } = facts(db, reading);
      const { signalDbm, signalPercent } = reading;
      const latest = { accessPointName, signalDbm, signalPercent };
      const validUntil = observedAt + 2 * batch.intervalSeconds * 1000;
      if (held && unchanged(held, next)) {
        store
          .update(sightings)
          .set({ ...latest, lastSeenAt: observedAt, validUntil })
          .where(eq(sightings.id, held.id))
          .run();
      } else {
        if (!held && waiting >= DEVICE_LIMITS.unlinked) {
          skipped += 1;
          continue;
        }
        if (held) end(held);
        else waiting += 1;
        store
          .insert(sightings)
          .values({
            ...next,
            ...latest,
            connectionId,
            generation,
            externalId: reading.externalId,
            assetId: held?.assetId ?? null,
            firstSeenAt: observedAt,
            lastSeenAt: observedAt,
            validUntil,
          })
          .run();
      }
      stored += 1;
    }
    return { status: 'stored', stored, skipped } as const;
  });
}

function openRow(db: DatabaseSync, id: number) {
  const row = syncDatabase(db)
    .select()
    .from(sightings)
    .where(and(eq(sightings.id, id), isNull(sightings.endedAt)))
    .get();
  if (!row) throw new InventoryError('inventory-not-found');
  return row;
}

function device(db: DatabaseSync, uid: string) {
  const row = assetRow(db, uid);
  if (row.archivedAt !== null || !deviceProfile(db, row.id))
    throw new InventoryError('inventory-not-found');
  return row;
}

/** A person says this item of a source is that device. */
export function linkSighting(db: DatabaseSync, uid: string, id: number) {
  atomically(db, () => {
    const asset = device(db, uid);
    const row = openRow(db, id);
    const policy = syncDatabase(db)
      .select()
      .from(sources)
      .where(eq(sources.connectionId, row.connectionId))
      .get();
    if (row.assetId !== null || !policy?.individual || policy.generation !== row.generation)
      throw new InventoryError('inventory-conflict');
    syncDatabase(db)
      .update(sightings)
      .set({ assetId: asset.id, unlinkedAt: null })
      .where(eq(sightings.id, id))
      .run();
  });
}

/** Ends the interval the item belonged to the device; it waits, unlinked, to be judged again. */
export function unlinkSighting(db: DatabaseSync, uid: string, id: number, now = Date.now()) {
  atomically(db, () => {
    const asset = device(db, uid);
    const row = openRow(db, id);
    if (row.assetId !== asset.id) throw new InventoryError('inventory-not-found');
    const store = syncDatabase(db);
    store.update(sightings).set({ endedAt: now }).where(eq(sightings.id, id)).run();
    const { id: _, assetId: __, endedAt: ___, ...rest } = row;
    store
      .insert(sightings)
      .values({ ...rest, firstSeenAt: row.lastSeenAt, unlinkedAt: now })
      .run();
  });
}
