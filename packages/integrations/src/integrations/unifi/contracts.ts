/**
 * Parsers for the local UniFi Network integration API. Shapes follow the official OpenAPI 3.1.0
 * document "UniFi Network API" version 11.1.65
 * (https://developer.ui.com/network/v11.1.65/openapi.json, fetched 2026-12-26). Only counts and the
 * application version leave this module. Names, MAC addresses and IP addresses are not stored.
 * The official client and device pages have no signal, band, per-client bytes or interface
 * counters. Those stay absent here rather than being derived. An optional classic read may add
 * band, signal and WAN counters later; it does not run from this module.
 */
import { hasControlChars } from '@homora/utils';
import type { NetworkAccessPointReading } from '../../network-clients.js';

/** The API allows at most 200 rows. Five pages is the most one read will walk. */
export const PAGE_LIMIT = 200;
export const MAX_PAGES = 5;
export const MAX_ROWS = PAGE_LIMIT * MAX_PAGES;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** The classic site name. No slash, query or encoding: it is placed in a path unchanged. */
const SITE_TOKEN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const FEATURES = ['accessPoint', 'switching', 'gateway'] as const;
export type UnifiFeature = (typeof FEATURES)[number];

export class UnifiInvalid extends Error {
  constructor() {
    super('Invalid response from UniFi.');
    this.name = 'UnifiInvalid';
  }
}
const invalid = () => new UnifiInvalid();
const record = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw invalid();
  return value as Record<string, unknown>;
};
const count = (value: unknown, max = Number.MAX_SAFE_INTEGER): number => {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0 || value > max)
    throw invalid();
  return value;
};

/** Lower-case UUID, or null. Compared and placed in a path, never returned from the summary. */
export function uuidOf(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const id = value.toLowerCase();
  return UUID.test(id) ? id : null;
}

export type UnifiPage = { totalCount: number; rows: unknown[] };

/**
 * One offset page. `limit` and `offset` must be the ones requested, and `count` must match the
 * rows. A short page while the total says more remain is rejected: the list would be a guess.
 */
export function parsePage(body: unknown, offset: number, limit: number): UnifiPage {
  const page = record(body);
  const totalCount = count(page.totalCount);
  if (count(page.limit) !== limit || count(page.offset) !== offset) throw invalid();
  const reported = count(page.count, limit);
  const rows = page.data;
  if (!Array.isArray(rows) || rows.length !== reported) throw invalid();
  if (offset > totalCount) throw invalid();
  if (reported !== Math.min(limit, totalCount - offset)) throw invalid();
  return { totalCount, rows };
}

export type UnifiSiteRow = { id: string; token: string | null };

/** One site. `token` is `internalReference` only when it is safe to place in a classic path. */
export function parseSiteRow(row: unknown): UnifiSiteRow {
  const raw = record(row);
  const id = uuidOf(raw.id);
  if (!id) throw invalid();
  const reference = raw.internalReference;
  return {
    id,
    token: typeof reference === 'string' && SITE_TOKEN.test(reference) ? reference : null,
  };
}

/** Site rows of one page of `GET /v1/sites`. Identifiers are only compared, never returned. */
export function parseSitePage(
  body: unknown,
  offset: number,
  limit: number,
): { totalCount: number; sites: UnifiSiteRow[] } {
  const page = parsePage(body, offset, limit);
  return { totalCount: page.totalCount, sites: page.rows.map((row) => parseSiteRow(row)) };
}

/**
 * Connected-client total from `GET .../clients?offset=0&limit=0`. Rows are not read. A page that
 * still contains rows is `not-reported`: the count would be taken from identifiable data.
 */
export function parseClientCount(body: unknown): number | 'not-reported' {
  const page = record(body);
  if (Array.isArray(page.data) && page.data.length > 0) return 'not-reported';
  return parsePage(body, 0, 0).totalCount;
}

/** `GET /v1/info`. A version that is not a short plain string is rejected. */
export function parseInfo(body: unknown): string {
  const version = record(body).applicationVersion;
  if (
    typeof version !== 'string' ||
    version.length === 0 ||
    version.length > 64 ||
    hasControlChars(version)
  )
    throw invalid();
  return version;
}

export type UnifiDeviceRow = {
  id: string;
  name: string;
  state: string;
  features: UnifiFeature[];
};

const cleanName = (value: unknown, id: string) => {
  if (typeof value !== 'string' || value.length > 512) return id;
  const name = value
    .replaceAll(/\p{Cc}/gu, '')
    .trim()
    .slice(0, 128);
  return name || id;
};

/** One adopted device. Unused required fields (MAC, address, model) are not read. */
export function parseDeviceRow(row: unknown): UnifiDeviceRow {
  const raw = record(row);
  const id = uuidOf(raw.id);
  if (!id) throw invalid();
  if (typeof raw.state !== 'string' || raw.state.length === 0 || raw.state.length > 64)
    throw invalid();
  if (!Array.isArray(raw.features) || raw.features.length > 8) throw invalid();
  const features: UnifiFeature[] = [];
  for (const feature of raw.features) {
    if (typeof feature !== 'string' || feature.length > 64) throw invalid();
    if (
      (FEATURES as readonly string[]).includes(feature) &&
      !features.includes(feature as UnifiFeature)
    )
      features.push(feature as UnifiFeature);
  }
  return { id, name: cleanName(raw.name, id), state: raw.state, features };
}

const STATE_BUCKET = {
  ONLINE: 'online',
  OFFLINE: 'offline',
  PENDING_ADOPTION: 'pending',
  CONNECTION_INTERRUPTED: 'interrupted',
  ISOLATED: 'isolated',
} as const;
type StateBucket = 'online' | 'offline' | 'pending' | 'interrupted' | 'isolated' | 'unknown';
const bucketOf = (state: string): StateBucket =>
  STATE_BUCKET[state as keyof typeof STATE_BUCKET] ?? 'unknown';

const AP_STATUS = {
  ONLINE: 'connected',
  OFFLINE: 'disconnected',
  PENDING_ADOPTION: 'pending',
  CONNECTION_INTERRUPTED: 'heartbeat-missed',
  ISOLATED: 'isolated',
} as const;

export type UnifiDeviceGroup = { total: number; online: number };
export type UnifiDevices = {
  total: number;
  online: number;
  offline: number;
  pending: number;
  interrupted: number;
  isolated: number;
  unknown: number;
  accessPoint: UnifiDeviceGroup;
  switching: UnifiDeviceGroup;
  gateway: UnifiDeviceGroup;
};

const emptyGroup = (): UnifiDeviceGroup => ({ total: 0, online: 0 });

export function emptyDevices(): UnifiDevices {
  return {
    total: 0,
    online: 0,
    offline: 0,
    pending: 0,
    interrupted: 0,
    isolated: 0,
    unknown: 0,
    accessPoint: emptyGroup(),
    switching: emptyGroup(),
    gateway: emptyGroup(),
  };
}

/**
 * Counts every device once. A device with several features is also counted once in each of those
 * groups. A feature or state the schema does not list stays out of the groups or in `unknown`.
 */
export function summarizeDevices(rows: readonly UnifiDeviceRow[]): UnifiDevices {
  const devices = emptyDevices();
  for (const row of rows) {
    devices.total++;
    devices[bucketOf(row.state)]++;
    for (const feature of row.features) {
      devices[feature].total++;
      if (row.state === 'ONLINE') devices[feature].online++;
    }
  }
  return devices;
}

export function accessPointsOf(rows: readonly UnifiDeviceRow[]): NetworkAccessPointReading[] {
  return rows
    .filter((row) => row.features.includes('accessPoint'))
    .map((row) => ({
      id: row.id,
      name: row.name,
      status: AP_STATUS[row.state as keyof typeof AP_STATUS] ?? 'unknown',
    }));
}

export type UnifiUnavailable = {
  clients?: 'failed' | 'not-reported';
  devices?: 'failed' | 'incomplete';
};
export type UnifiSummary = {
  applicationVersion: string | null;
  clients: { total: number } | null;
  devices: UnifiDevices | null;
  /** Why a section is null. An empty object means both sections are present. */
  unavailable: UnifiUnavailable;
};

/** Validates a cached summary for the widget. Extra fields are dropped. Null when it is not one. */
export function parseSummary(value: unknown): UnifiSummary | null {
  try {
    const input = record(value);
    const unavailable = record(input.unavailable ?? {});
    const clientsReason = unavailable.clients;
    const devicesReason = unavailable.devices;
    if (
      clientsReason !== undefined &&
      clientsReason !== 'failed' &&
      clientsReason !== 'not-reported'
    )
      return null;
    if (devicesReason !== undefined && devicesReason !== 'failed' && devicesReason !== 'incomplete')
      return null;
    let applicationVersion: string | null = null;
    if (input.applicationVersion !== null) {
      applicationVersion = parseInfo({ applicationVersion: input.applicationVersion });
    }
    // The announced total can pass the page cap; only the rows we store are capped.
    const clients = input.clients === null ? null : { total: count(record(input.clients).total) };
    let devices: UnifiDevices | null = null;
    if (input.devices !== null) {
      const raw = record(input.devices);
      const groupOf = (item: unknown): UnifiDeviceGroup => {
        const rawGroup = record(item);
        return { total: count(rawGroup.total), online: count(rawGroup.online) };
      };
      devices = {
        total: count(raw.total),
        online: count(raw.online),
        offline: count(raw.offline),
        pending: count(raw.pending),
        interrupted: count(raw.interrupted),
        isolated: count(raw.isolated),
        unknown: count(raw.unknown),
        accessPoint: groupOf(raw.accessPoint),
        switching: groupOf(raw.switching),
        gateway: groupOf(raw.gateway),
      };
    }
    return {
      applicationVersion,
      clients,
      devices,
      unavailable: {
        ...(clientsReason === 'failed' || clientsReason === 'not-reported'
          ? { clients: clientsReason }
          : {}),
        ...(devicesReason === 'failed' || devicesReason === 'incomplete'
          ? { devices: devicesReason }
          : {}),
      },
    };
  } catch {
    return null;
  }
}
