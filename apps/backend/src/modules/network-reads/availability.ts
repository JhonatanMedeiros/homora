/** Whether the network answers now, from connectivity references and the sources being read. */
import type { DatabaseSync } from 'node:sqlite';
import { inArray } from 'drizzle-orm';
import { integrationInstances, syncDatabase } from '@homora/db';
import { readDeviceNetwork } from '../devices/index.js';
import { readSourceCoverage } from '../inventory/index.js';
import {
  createIncidentStore,
  createMeasurementGuard,
  createObservationStore,
} from '../monitoring/index.js';
import { listTrafficSources } from '../traffic/index.js';

/** Sources listed in one answer. */
export const SOURCE_LIMIT = 20;

const epoch = (value: string | null) => (value === null ? null : Date.parse(value));

function connectivity(db: DatabaseSync, now: number) {
  const observations = createObservationStore(db);
  const { links } = readDeviceNetwork(
    {
      sqlite: db,
      serviceMonitor: {
        snapshot: () => Object.fromEntries(observations.list(now).map((row) => [row.id, row])),
      },
      incidents: createIncidentStore(db),
      measurement: createMeasurementGuard(db),
    },
    now,
  );
  return links.map(({ checkedAt, downSince, ...link }) =>
    Object.assign(link, { checkedAt: epoch(checkedAt), downSince: epoch(downSince) }),
  );
}

function sources(db: DatabaseSync, now: number) {
  const coverage = new Map(
    readSourceCoverage(db, now).map(({ connectionId, ...rest }) => [connectionId, rest]),
  );
  const traffic = new Map(
    // Nothing is collected here, so which kinds could be is not asked.
    listTrafficSources(db, () => false).map((source) => [source.connectionId, source]),
  );
  const ids = [...new Set([...coverage.keys(), ...traffic.keys()])].sort((a, b) => a - b);
  const listed = ids.slice(0, SOURCE_LIMIT);
  const providers = new Map(
    listed.length === 0
      ? []
      : syncDatabase(db)
          .select({ id: integrationInstances.id, type: integrationInstances.type })
          .from(integrationInstances)
          .where(inArray(integrationInstances.id, listed))
          .all()
          .map((row) => [row.id, row.type]),
  );
  return {
    total: ids.length,
    items: listed.map((connectionId) => {
      const recorded = traffic.get(connectionId);
      return {
        connectionId,
        provider: providers.get(connectionId) ?? null,
        clientReadings: coverage.get(connectionId) ?? null,
        trafficRecording: recorded
          ? {
              recording: recorded.recording,
              attemptedAt: recorded.attemptedAt,
              failure: recorded.failure,
            }
          : null,
      };
    }),
  };
}

export function readNetworkAvailability(db: DatabaseSync, now = Date.now()) {
  const listed = sources(db, now);
  return {
    generatedAt: now,
    connectivity: connectivity(db, now),
    // While held, a failed check says nothing about what it checks.
    measurementHeld: createMeasurementGuard(db).current() !== null,
    sources: listed.items,
    sourcesTotal: listed.total,
    truncated: listed.total > listed.items.length,
  };
}
