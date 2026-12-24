/**
 * Reads the individual clients of consented sources and hands them to the one door,
 * `recordSightings`. One read per connection at a time; consent is asked before each read and
 * again when it is stored.
 */
import type { DatabaseSync } from 'node:sqlite';
import type { NetworkClientsReading } from '@homora/integrations/backend';
import {
  DEVICE_LIMITS,
  networkReadFailureOf,
  type NetworkReadFailure,
  type NetworkReadingGap,
} from '@homora/shared';
import {
  consentOf,
  consentedConnections,
  saveFailure,
  saveReading,
  type ReadingReport,
} from './collection-report.js';
import { recordClientTraffic } from './client-traffic.js';
import { recordSourceFailure, recordTransitions } from './event-recording.js';
import { recordSightings } from './sightings.js';

/**
 * Reads one connection. Null when there is nothing to record: the connection is gone, its type
 * cannot collect, its reads are paused or it changed while being read.
 */
export type ReadNetworkClients = (connectionId: number) => Promise<NetworkClientsReading | null>;

type Client = NetworkClientsReading['clients'][number];
type AccessPoints = NonNullable<ReadingReport['accessPoints']>;

const noClients = () => ({ '2.4': 0, '5': 0, '6': 0, unknown: 0 });

/** Connected wireless clients per access point and band; the source's list also shows empty ones. */
function accessPoints(reading: NetworkClientsReading, wireless: readonly Client[]) {
  const points = new Map<string, AccessPoints[number]>(
    (reading.accessPoints ?? []).map((point) => [
      point.id,
      { id: point.id, name: point.name, state: point.status, clients: noClients() },
    ]),
  );
  for (const client of wireless) {
    if (!client.accessPoint) continue;
    const { id, name } = client.accessPoint;
    let point = points.get(id);
    if (!point) {
      point = { id, name: name ?? id, state: 'unknown', clients: noClients() };
      points.set(id, point);
    }
    point.clients[client.band ?? 'unknown'] += 1;
  }
  return Array.from(points.values()).sort((a, b) => a.name.localeCompare(b.name));
}

function summarize(
  reading: NetworkClientsReading,
  observedAt: number,
  extra: NetworkReadingGap[],
): ReadingReport {
  const online = reading.clients.filter((client) => client.online);
  const wireless = online.filter((client) => client.linkType === 'wifi');
  const observed = (kind: 'wired' | 'wireless', total: number) =>
    reading.notObserved?.includes(kind) ? null : total;
  return {
    observedAt,
    gaps: [...new Set([...reading.gaps, ...extra])],
    connected: reading.notObserved?.length ? null : online.length,
    wired: observed('wired', online.filter((client) => client.linkType === 'wired').length),
    wireless: observed('wireless', wireless.length),
    unattributed: wireless.filter((client) => !client.accessPoint).length,
    accessPoints: accessPoints(reading, wireless),
  };
}

const sighting = (client: Client) => ({
  externalId: client.id,
  mac: client.mac,
  hostname: client.hostname,
  address: client.address,
  linkType: client.linkType,
  presence: client.online,
  accessPointKey: client.accessPoint?.id ?? null,
  accessPointName: client.accessPoint?.name ?? null,
  band: client.band,
  signalDbm: client.signalDbm,
  signalPercent: client.signalPercent,
});

type Dependencies = {
  db: DatabaseSync;
  read: ReadNetworkClients;
  onFailure: (connectionId: number, reason: NetworkReadFailure | 'collector') => void;
  clock?: () => number;
};

export function createNetworkCollector({ db, read, onFailure, clock = Date.now }: Dependencies) {
  const running = new Set<number>();
  let stopped = false;
  let timer: NodeJS.Timeout | undefined;

  /** Kept with the consent for the source's card, and as the reason of a gap in its history. */
  function fail(connectionId: number, generation: number, reason: NetworkReadFailure, at: number) {
    saveFailure(db, connectionId, generation, reason, at);
    recordSourceFailure(db, connectionId, generation, at, reason);
    onFailure(connectionId, reason);
  }

  async function readAndRecord(connectionId: number, generation: number) {
    const startedAt = clock();
    let reading;
    try {
      reading = await read(connectionId);
    } catch (error) {
      const failure = networkReadFailureOf(error);
      if (stopped || failure === 'changed') return;
      fail(connectionId, generation, failure, startedAt);
      return;
    }
    if (!reading || stopped) return;
    const clients = reading.clients.slice(0, DEVICE_LIMITS.batch);
    const recorded = recordSightings(
      db,
      {
        connectionId,
        generation,
        observedAt: startedAt,
        intervalSeconds: DEVICE_LIMITS.collectionSeconds,
        sightings: clients.map((client) => sighting(client)),
      },
      clock(),
    );
    if (recorded.status === 'invalid') fail(connectionId, generation, 'unavailable', startedAt);
    if (recorded.status !== 'stored') return;
    recordClientTraffic(db, connectionId, generation, startedAt, clients);
    const extra: NetworkReadingGap[] = [];
    if (clients.length < reading.clients.length) extra.push('truncated');
    if (recorded.skipped > 0) extra.push('waiting-limit');
    const summary = summarize({ ...reading, clients }, startedAt, extra);
    saveReading(db, connectionId, generation, summary);
    recordTransitions(db, {
      connectionId,
      generation,
      observedAt: startedAt,
      clients,
      accessPoints: reading.accessPoints,
      gaps: summary.gaps,
    });
  }

  /** Never rejects: it runs on a timer and after a consent, with nobody waiting for it. */
  async function collect(connectionId: number) {
    if (stopped || running.has(connectionId)) return;
    running.add(connectionId);
    try {
      const consent = consentOf(db, connectionId);
      if (consent) await readAndRecord(connectionId, consent.generation);
    } catch {
      onFailure(connectionId, 'collector');
    } finally {
      running.delete(connectionId);
    }
  }

  const tick = async () => {
    await Promise.all(consentedConnections(db).map((id) => collect(id)));
  };

  function start() {
    if (timer) return;
    stopped = false;
    timer = setInterval(() => void tick(), DEVICE_LIMITS.collectionSeconds * 1000);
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
