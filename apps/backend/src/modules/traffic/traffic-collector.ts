/** Reads the counters of the connections a person chose to record. One read each at a time. */
import type { DatabaseSync } from 'node:sqlite';
import { and, eq } from 'drizzle-orm';
import { networkTrafficSources, syncDatabase } from '@homora/db';
import type { NetworkCountersSample } from '@homora/integrations/backend';
import { networkReadFailureOf, TRAFFIC_LIMITS, type NetworkReadFailure } from '@homora/shared';
import { purgeTraffic, recordTrafficSample } from './traffic-history.js';
import { recordingConnections } from './traffic-sources.js';

/**
 * One sample of a connection. Null when there is nothing to record: the connection is gone, its
 * type cannot collect or its reads are paused.
 */
export type ReadNetworkCounters = (connectionId: number) => Promise<NetworkCountersSample | null>;

type Dependencies = {
  db: DatabaseSync;
  read: ReadNetworkCounters;
  onFailure: (connectionId: number, reason: NetworkReadFailure | 'collector') => void;
  clock?: () => number;
};

export function createTrafficCollector({ db, read, onFailure, clock = Date.now }: Dependencies) {
  const running = new Set<number>();
  let stopped = false;
  let timer: NodeJS.Timeout | undefined;

  function saveFailure(connectionId: number, failure: NetworkReadFailure, attemptedAt: number) {
    syncDatabase(db)
      .update(networkTrafficSources)
      .set({ failure, attemptedAt })
      .where(
        and(
          eq(networkTrafficSources.connectionId, connectionId),
          eq(networkTrafficSources.recording, true),
        ),
      )
      .run();
  }

  async function readAndRecord(connectionId: number) {
    const startedAt = clock();
    let sample;
    try {
      sample = await read(connectionId);
    } catch (error) {
      const failure = networkReadFailureOf(error);
      if (stopped || failure === 'changed') return;
      saveFailure(connectionId, failure, startedAt);
      // Turned off is the connection's own setting, not a failed attempt.
      if (failure !== 'turned-off') onFailure(connectionId, failure);
      return;
    }
    if (sample && !stopped) recordTrafficSample(db, connectionId, sample);
  }

  /** Never rejects: it runs on a timer and after a choice, with nobody waiting for it. */
  async function collect(connectionId: number) {
    if (stopped || running.has(connectionId)) return;
    running.add(connectionId);
    try {
      if (recordingConnections(db).includes(connectionId)) await readAndRecord(connectionId);
    } catch {
      onFailure(connectionId, 'collector');
    } finally {
      running.delete(connectionId);
    }
  }

  /** Expired buckets go in batches, with a turn of the event loop between them. */
  function purge() {
    if (stopped) return;
    if (purgeTraffic(db, clock())) setImmediate(purge);
  }

  async function tick() {
    purge();
    await Promise.all(recordingConnections(db).map((id) => collect(id)));
  }

  function start() {
    if (timer) return;
    stopped = false;
    timer = setInterval(() => void tick(), TRAFFIC_LIMITS.sampleSeconds * 1000);
    timer.unref();
    void tick();
  }

  function stop() {
    stopped = true;
    if (timer) clearInterval(timer);
    timer = undefined;
  }

  return { collect, tick, start, stop };
}
