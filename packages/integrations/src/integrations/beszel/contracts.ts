import { hasControlChars } from '@homora/utils';

/** Five minutes: five times Beszel's one-minute collection bucket. */
export const STALE_AFTER_MS = 5 * 60 * 1000;

/** Requested PocketBase page size. A hub may answer with a smaller `perPage`. */
export const BESZEL_PAGE_SIZE = 200;

/**
 * Readings stop instead of publishing a partial count. Twenty-five pages covers the ceiling
 * when a hub caps pages at 20 records.
 */
export const BESZEL_MAX_SYSTEMS = 500;
export const BESZEL_MAX_PAGES = 25;

/** The page widget lists at most this many systems that need attention. */
export const BESZEL_WORST_LIMIT = 8;

export const BESZEL_SYSTEMS_COLLECTION = '/api/collections/systems/records';

export type SystemState = 'up' | 'down' | 'paused' | 'pending' | 'stale' | 'unknown';

export type SystemReading = {
  id: string;
  name: string;
  state: SystemState;
  cpu: number | null;
  memory: number | null;
  disk: number | null;
  updated: string | null;
};

export type SystemCounts = Record<SystemState, number>;

export type Summary = {
  counts: SystemCounts;
  total: number;
  /** Systems that are down, stale, unknown or pending. Paused and up are not included. */
  attention: number;
  worst: SystemReading[];
};

const ATTENTION = ['down', 'stale', 'unknown', 'pending'] as const;
const RANK: Record<(typeof ATTENTION)[number], number> = {
  down: 0,
  stale: 1,
  unknown: 2,
  pending: 3,
};

const invalid = () => new Error('Invalid response from Beszel.');

/**
 * PocketBase record ids are 15 lowercase alphanumerics, but a hub also holds systems
 * inserted by hand or by older tooling (`sys` + hex, 14 to 17 chars). The id is opaque,
 * so only the charset and a bound are enforced — pinning the length rejected live systems.
 */
const ID_PATTERN = /^[a-z0-9]{1,64}$/;
const UPDATED_PATTERN = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?)Z$/;

export function systemsPath(page: number): string {
  const params = new URLSearchParams({
    page: String(page),
    perPage: String(BESZEL_PAGE_SIZE),
    fields: 'id,name,status,updated,info',
  });
  return `${BESZEL_SYSTEMS_COLLECTION}?${params.toString()}`;
}

function percent(value: unknown): number | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 100)
    throw invalid();
  return value;
}

function byteCount(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) throw invalid();
  return value;
}

/**
 * Memory percentage comes from `mp`. When `mp` is absent, it is `mem` used/total in bytes.
 * The deprecated gigabyte fields (`m`, `mu`, `mb`, `s`, `su`) are never read.
 */
function memoryPercent(info: Record<string, unknown>): number | null {
  if (Object.hasOwn(info, 'mp')) return percent(info.mp);
  if (!Object.hasOwn(info, 'mem') || info.mem === null) return null;
  const mem = info.mem;
  if (!Array.isArray(mem) || mem.length < 2 || mem.length > 4) throw invalid();
  const parts = mem.map((value) => byteCount(value));
  const total = parts[0]!;
  const used = parts[1]!;
  if (used > total) throw invalid();
  if (total === 0) return null;
  return (used / total) * 100;
}

function readInfo(info: unknown): Pick<SystemReading, 'cpu' | 'memory' | 'disk'> {
  if (info === undefined || info === null) return { cpu: null, memory: null, disk: null };
  if (typeof info !== 'object' || Array.isArray(info)) throw invalid();
  const record = info as Record<string, unknown>;
  return {
    cpu: percent(record.cpu),
    memory: memoryPercent(record),
    disk: percent(record.dp),
  };
}

function readUpdated(value: unknown): { iso: string | null; ms: number | null } {
  if (value === undefined || value === null || value === '') return { iso: null, ms: null };
  if (typeof value !== 'string' || value.length > 40) throw invalid();
  const match = UPDATED_PATTERN.exec(value);
  if (!match) throw invalid();
  const ms = Date.parse(`${match[1]}T${match[2]}Z`);
  if (!Number.isFinite(ms)) throw invalid();
  return { iso: new Date(ms).toISOString(), ms };
}

/**
 * `paused`, `down` and `pending` keep their own state. Only `up` becomes `stale` when
 * `updated` is missing or older than {@link STALE_AFTER_MS}. Anything else is `unknown`.
 */
export function systemState(status: string, updatedMs: number | null, now: number): SystemState {
  if (status === 'paused') return 'paused';
  if (status === 'down') return 'down';
  if (status === 'pending') return 'pending';
  if (status === 'up') {
    if (updatedMs === null || now - updatedMs > STALE_AFTER_MS) return 'stale';
    return 'up';
  }
  return 'unknown';
}

function readSystem(item: unknown, now: number, secret: string): SystemReading {
  if (!item || typeof item !== 'object' || Array.isArray(item)) throw invalid();
  const record = item as Record<string, unknown>;
  const { id, name, status } = record;
  if (typeof id !== 'string' || !ID_PATTERN.test(id)) throw invalid();
  if (typeof name !== 'string' || name.length === 0 || name.length > 128 || hasControlChars(name))
    throw invalid();
  if (typeof status !== 'string' || status.length === 0 || status.length > 32) throw invalid();
  if (secret && (id.includes(secret) || name.includes(secret))) throw invalid();
  const updated = readUpdated(record.updated);
  const metrics = readInfo(record.info);
  return {
    id,
    name,
    state: systemState(status, updated.ms, now),
    ...metrics,
    updated: updated.iso,
  };
}

export type SystemPage = {
  page: number;
  perPage: number;
  totalItems: number;
  totalPages: number;
  items: SystemReading[];
};

export function parseSystemPage(body: unknown, now: number, secret: string): SystemPage {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw invalid();
  const value = body as Record<string, unknown>;
  const { page, perPage, totalItems, totalPages, items } = value;
  if (
    typeof page !== 'number' ||
    !Number.isSafeInteger(page) ||
    page < 1 ||
    typeof perPage !== 'number' ||
    !Number.isSafeInteger(perPage) ||
    perPage < 1 ||
    perPage > BESZEL_PAGE_SIZE ||
    typeof totalItems !== 'number' ||
    !Number.isSafeInteger(totalItems) ||
    totalItems < 0 ||
    totalItems > BESZEL_MAX_SYSTEMS ||
    typeof totalPages !== 'number' ||
    !Number.isSafeInteger(totalPages) ||
    totalPages < 0 ||
    totalPages !== (totalItems === 0 ? 0 : Math.ceil(totalItems / perPage)) ||
    !Array.isArray(items) ||
    items.length > perPage
  )
    throw invalid();
  return {
    page,
    perPage,
    totalItems,
    totalPages,
    items: items.map((item) => readSystem(item, now, secret)),
  };
}

function pressure(system: SystemReading): number {
  return Math.max(system.cpu ?? -1, system.memory ?? -1, system.disk ?? -1);
}

export function summarize(systems: readonly SystemReading[]): Summary {
  const counts: SystemCounts = { up: 0, down: 0, paused: 0, pending: 0, stale: 0, unknown: 0 };
  const seen = new Set<string>();
  for (const system of systems) {
    if (seen.has(system.id)) throw invalid();
    seen.add(system.id);
    counts[system.state] += 1;
  }
  const worst = systems
    .filter((system): system is SystemReading & { state: (typeof ATTENTION)[number] } =>
      Object.hasOwn(RANK, system.state),
    )
    .sort(
      (a, b) =>
        RANK[a.state] - RANK[b.state] ||
        pressure(b) - pressure(a) ||
        (a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
    )
    .slice(0, BESZEL_WORST_LIMIT)
    .map(({ id, name, state, cpu, memory, disk, updated }) => ({
      id,
      name,
      state,
      cpu,
      memory,
      disk,
      updated,
    }));
  const attention = counts.down + counts.stale + counts.unknown + counts.pending;
  return { counts, total: systems.length, attention, worst };
}

const STATES = new Set<SystemState>(['up', 'down', 'paused', 'pending', 'stale', 'unknown']);

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function isMetric(value: unknown): value is number | null {
  return (
    value === null ||
    (typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100)
  );
}

/** Re-reads a stored observation. Returns null when it is not a summary this adapter produced. */
export function parseSummary(value: unknown): Summary | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const data = value as Record<string, unknown>;
  const counts = data.counts;
  if (!counts || typeof counts !== 'object' || Array.isArray(counts)) return null;
  const tally = counts as Record<string, unknown>;
  if (![...STATES].every((state) => isCount(tally[state]))) return null;
  const parsedCounts = {
    up: tally.up as number,
    down: tally.down as number,
    paused: tally.paused as number,
    pending: tally.pending as number,
    stale: tally.stale as number,
    unknown: tally.unknown as number,
  };
  const attention =
    parsedCounts.down + parsedCounts.stale + parsedCounts.unknown + parsedCounts.pending;
  if (
    !isCount(data.total) ||
    data.total !== Object.values(parsedCounts).reduce((sum, count) => sum + count, 0) ||
    data.attention !== attention ||
    !Array.isArray(data.worst) ||
    data.worst.length > BESZEL_WORST_LIMIT ||
    data.worst.length > attention
  )
    return null;
  const worst: SystemReading[] = [];
  for (const item of data.worst) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const row = item as Record<string, unknown>;
    if (
      typeof row.id !== 'string' ||
      !ID_PATTERN.test(row.id) ||
      typeof row.name !== 'string' ||
      row.name.length === 0 ||
      row.name.length > 128 ||
      hasControlChars(row.name) ||
      typeof row.state !== 'string' ||
      !Object.hasOwn(RANK, row.state) ||
      !isMetric(row.cpu) ||
      !isMetric(row.memory) ||
      !isMetric(row.disk) ||
      (row.updated !== null &&
        (typeof row.updated !== 'string' || !Number.isFinite(Date.parse(row.updated))))
    )
      return null;
    worst.push({
      id: row.id,
      name: row.name,
      state: row.state as SystemReading['state'],
      cpu: row.cpu as number | null,
      memory: row.memory as number | null,
      disk: row.disk as number | null,
      updated: row.updated as string | null,
    });
  }
  return { counts: parsedCounts, total: data.total as number, attention, worst };
}
