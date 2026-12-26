/** A person's choice to record one connection's traffic, and what each connection can offer. */
import type { DatabaseSync } from 'node:sqlite';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import type { TrafficDevice, TrafficSource } from '@homora/contracts';
import {
  integrationInstances,
  networkTrafficBuckets,
  networkTrafficSources,
  syncDatabase,
} from '@homora/db';
import { NETWORK_READ_FAILURES, TRAFFIC_RETENTION, TRAFFIC_SKIPS } from '@homora/shared';
import { atomically } from '../../core/atomically.js';

const sources = networkTrafficSources;
const buckets = networkTrafficBuckets;

/** Whether this version can read interface counters from a kind of connection. */
export type CollectsTraffic = (connectionType: string) => boolean;

const count = z.number().int().nonnegative();
const sampleSchema = z.object({
  /** Null once recording stopped or the connection changed: the next sample starts over. */
  observedAt: count.nullable(),
  uptimeSeconds: count.nullable(),
  interfaces: z.array(
    z.object({
      name: z.string(),
      device: z.string(),
      upSeconds: count.nullable(),
      rxBytes: count,
      txBytes: count,
    }),
  ),
  skipped: z.record(z.string(), z.enum(TRAFFIC_SKIPS)),
  truncated: z.boolean().optional(),
});
export type StoredSample = z.output<typeof sampleSchema>;

/** A value this version cannot read says nothing, rather than something wrong. */
export function storedSample(text: string | null): StoredSample | null {
  if (!text) return null;
  try {
    return sampleSchema.parse(JSON.parse(text));
  } catch {
    return null;
  }
}

export const recordingConnections = (db: DatabaseSync) =>
  syncDatabase(db)
    .select({ id: sources.connectionId })
    .from(sources)
    .where(eq(sources.recording, true))
    .all()
    .map((row) => row.id);

const unpaired = (text: string | null) => {
  const sample = storedSample(text);
  return sample && JSON.stringify({ ...sample, observedAt: null, skipped: {} });
};

/** Keeps the recorded history but compares nothing across this moment. */
export function breakPairing(db: DatabaseSync, connectionId: number) {
  const store = syncDatabase(db);
  const row = store.select().from(sources).where(eq(sources.connectionId, connectionId)).get();
  if (!row) return;
  store
    .update(sources)
    .set({ sample: unpaired(row.sample), failure: null, attemptedAt: null })
    .where(eq(sources.connectionId, connectionId))
    .run();
}

export function setTrafficRecording(
  db: DatabaseSync,
  collects: CollectsTraffic,
  connectionId: number,
  input: { recording: boolean; erase: boolean },
): 'saved' | 'missing' | 'unsupported' {
  return atomically(db, () => {
    const store = syncDatabase(db);
    const connection = store
      .select()
      .from(integrationInstances)
      .where(eq(integrationInstances.id, connectionId))
      .get();
    if (!connection) return 'missing';
    // Stopping and erasing always work; recording needs something that can be read.
    if (input.recording && !collects(connection.type)) return 'unsupported';
    const held = store.select().from(sources).where(eq(sources.connectionId, connectionId)).get();
    const keeps = input.recording && held?.recording === true && !input.erase;
    const values = {
      recording: input.recording,
      // Turning it on again with nothing changed leaves the pairing as it is.
      ...(keeps
        ? {}
        : {
            sample: input.erase ? null : unpaired(held?.sample ?? null),
            failure: null,
            attemptedAt: null,
          }),
    };
    store
      .insert(sources)
      .values({ connectionId, ...values })
      .onConflictDoUpdate({ target: sources.connectionId, set: values })
      .run();
    if (input.erase) store.delete(buckets).where(eq(buckets.connectionId, connectionId)).run();
    return 'saved';
  });
}

/** The devices of the last sample, then those that only have history. */
function devicesOf(sample: StoredSample | null, recorded: readonly string[]): TrafficDevice[] {
  const names = new Map<string, string[]>();
  for (const item of sample?.interfaces ?? [])
    names.set(item.device, [...(names.get(item.device) ?? []), item.name]);
  for (const device of recorded) if (!names.has(device)) names.set(device, []);
  return [...names].map(([device, list]) => ({
    device,
    names: Array.from(list).sort(),
    skipped: sample?.skipped[device] ?? null,
  }));
}

export function listTrafficSources(db: DatabaseSync, collects: CollectsTraffic): TrafficSource[] {
  const store = syncDatabase(db);
  const policies = new Map(
    store
      .select()
      .from(sources)
      .all()
      .map((row) => [row.connectionId, row]),
  );
  const recorded = new Map<number, string[]>();
  for (const row of store
    .selectDistinct({ connectionId: buckets.connectionId, device: buckets.device })
    .from(buckets)
    // The longest kept size has every device that has any history.
    .where(eq(buckets.resolution, TRAFFIC_RETENTION.at(-1)!.seconds))
    .orderBy(buckets.device)
    .all())
    recorded.set(row.connectionId, [...(recorded.get(row.connectionId) ?? []), row.device]);
  return store
    .select()
    .from(integrationInstances)
    .orderBy(integrationInstances.name, integrationInstances.id)
    .all()
    .flatMap((connection): TrafficSource[] => {
      const able = collects(connection.type);
      const policy = policies.get(connection.id);
      const history = recorded.get(connection.id) ?? [];
      if (!able && !policy && history.length === 0) return [];
      const sample = storedSample(policy?.sample ?? null);
      return [
        {
          connectionId: connection.id,
          name: connection.name,
          provider: connection.type,
          collects: able,
          recording: policy?.recording ?? false,
          devices: devicesOf(sample, history),
          truncated: sample?.truncated === true,
          attemptedAt: policy?.attemptedAt ?? null,
          failure: NETWORK_READ_FAILURES.find((reason) => reason === policy?.failure) ?? null,
        },
      ];
    });
}
