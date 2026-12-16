import {
  parseDeviceIncidents,
  parseDeviceServiceDetail,
  parseDeviceStatus,
  type DeviceIncident,
  type DeviceIncidents,
  type DeviceRange,
  type DeviceServiceDetail,
  type DeviceStatus,
} from '@homora/device-contract';

/**
 * What the phone keeps to be read without a connection, of the pairing in use only. Everything here
 * is an answer the server gave: nothing is fetched ahead or filled in.
 */

export const RETENTION_DAYS = 7;
export const RETENTION_MS = RETENTION_DAYS * 24 * 60 * 60_000;
export const BUDGET_BYTES = 1024 * 1024;
/** A clock set back would otherwise let an answer stay longer than the limit. */
const CLOCK_SLACK_MS = 5 * 60_000;

/** `at` is when the phone received the answer. Reading or a failed attempt never changes it. */
export type Saved<T> = { at: number; value: T };

export type History = {
  pairing: string;
  status?: Saved<DeviceStatus>;
  incidents?: Saved<DeviceIncidents>;
  /** By `detailKey`. */
  details: Record<string, Saved<DeviceServiceDetail>>;
};

/** A period longer than the limit is never kept. */
export const isKept = (range: DeviceRange) => range !== '30d';

export const detailKey = (id: number, range: DeviceRange) => `${id}:${range}`;

export const emptyHistory = (pairing: string): History => ({ pairing, details: {} });

export const isExpired = (at: number, now: number) =>
  now - at > RETENTION_MS || at - now > CLOCK_SLACK_MS;

/** An outage still open when it was read stays: it is what was happening then. */
const recent = <T extends DeviceIncident>(incidents: T[], cutoff: number) =>
  incidents.filter(({ endedAt }) => endedAt === null || Date.parse(endedAt) >= cutoff);

const trimIncidents = (value: DeviceIncidents, cutoff: number): DeviceIncidents => ({
  ...value,
  days: Math.min(value.days, RETENTION_DAYS),
  incidents: recent(value.incidents, cutoff),
  maintenance: value.maintenance.filter(({ endsAt }) => Date.parse(endsAt) >= cutoff),
});

/** Drops the slots that ended before the limit; the figures stay as the server computed them. */
function trimDetail(value: DeviceServiceDetail, cutoff: number): DeviceServiceDetail {
  const start = Date.parse(value.start);
  const incidents = recent(value.incidents, cutoff);
  // Without times nothing says how old a slot is.
  if (!Number.isFinite(start) || value.slotMs <= 0) return { ...value, slots: [], incidents };
  const gone = Math.max(0, Math.floor((cutoff - start) / value.slotMs));
  return {
    ...value,
    start: gone ? new Date(start + gone * value.slotMs).toISOString() : value.start,
    slots: value.slots.slice(gone),
    incidents,
  };
}

/** Removes what passed the limit, records and the older samples inside them alike. */
export function expire(history: History, now: number): History {
  const cutoff = now - RETENTION_MS;
  const { pairing, status, incidents, details } = history;
  return {
    pairing,
    ...(status && !isExpired(status.at, now) ? { status } : {}),
    ...(incidents && !isExpired(incidents.at, now)
      ? { incidents: { at: incidents.at, value: trimIncidents(incidents.value, cutoff) } }
      : {}),
    details: Object.fromEntries(
      Object.entries(details).flatMap(([key, { at, value }]) =>
        isExpired(at, now) ? [] : [[key, { at, value: trimDetail(value, cutoff) }]],
      ),
    ),
  };
}

function readSaved<T>(value: unknown, parse: (body: unknown) => T | null): Saved<T> | null {
  const { at, value: body } = (value ?? {}) as { at?: unknown; value?: unknown };
  const parsed = typeof at === 'number' ? parse(body) : null;
  return parsed ? { at: at as number, value: parsed } : null;
}

/** A damaged file, or one of another pairing, reads as nothing kept. */
export function parseHistory(text: string | null, pairing: string, now: number): History {
  type Stored = Partial<Record<keyof History, unknown>> | null;
  let stored: Stored = null;
  try {
    stored = JSON.parse(text ?? 'null') as Stored;
  } catch {
    // An unreadable file counts as empty.
  }
  if (stored?.pairing !== pairing) return emptyHistory(pairing);
  const status = readSaved(stored.status, parseDeviceStatus);
  const incidents = readSaved(stored.incidents, parseDeviceIncidents);
  const details = Object.entries((stored.details ?? {}) as Record<string, unknown>).flatMap(
    ([key, value]) => {
      const saved = readSaved(value, parseDeviceServiceDetail);
      return saved ? [[key, saved]] : [];
    },
  );
  return expire(
    {
      pairing,
      ...(status ? { status } : {}),
      ...(incidents ? { incidents } : {}),
      details: Object.fromEntries(details) as History['details'],
    },
    now,
  );
}

const size = (text: string) => new TextEncoder().encode(text).byteLength;

/**
 * The text to store, within the budget: the oldest history goes first and the latest status last.
 * Null when not even that fits.
 */
export function serializeHistory(history: History, budget = BUDGET_BYTES): string | null {
  const kept: History = { ...history, details: { ...history.details } };
  const oldest = [
    ...Object.entries(history.details).map(([key, { at }]) => ({
      at,
      drop: () => void delete kept.details[key],
    })),
    ...(history.incidents
      ? [{ at: history.incidents.at, drop: () => void delete kept.incidents }]
      : []),
  ].sort((a, b) => a.at - b.at);
  let text = JSON.stringify(kept);
  for (const { drop } of oldest) {
    if (size(text) <= budget) break;
    drop();
    text = JSON.stringify(kept);
  }
  return size(text) <= budget ? text : null;
}
