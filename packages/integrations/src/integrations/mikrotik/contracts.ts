/**
 * Parsers for the RouterOS 7 REST answers Homora reads. Field names follow the RouterOS 7.26
 * manual (REST API, interface, wifi and wireless registration tables, DHCP server lease). GET
 * answers are strings. A value that is missing or not the shape below is unknown, never a guess.
 * Compound `bytes` and `band` were not captured from a router; only the forms spelled out here
 * are accepted.
 */
import type { NetworkInterfaceCounters } from '../../network-counters.js';

export const MAX_INTERFACES = 128;
export const MAX_CLIENTS = 1024;

/** An answer that does not have the documented shape. The message never carries its content. */
export class MikroTikInvalid extends Error {
  constructor() {
    super('Invalid MikroTik response.');
    this.name = 'MikroTikInvalid';
  }
}

/** More interfaces than a summary or a counter sample may treat as complete. */
export class MikroTikTooMany extends MikroTikInvalid {
  constructor() {
    super();
    this.name = 'MikroTikTooMany';
  }
}

const INTEGER = /^-?(?:0|[1-9]\d*)$/;
const NATURAL = /^(?:0|[1-9]\d*)$/;
/** Weeks, days, hours, minutes, seconds, milliseconds, in that order, as RouterOS prints uptime. */
const DURATION =
  /^(?:(\d{1,10})w)?(?:(\d{1,10})d)?(?:(\d{1,10})h)?(?:(\d{1,10})m)?(?:(\d{1,10})s)?(?:(\d{1,10})ms)?$/;
const BAND_TOKEN = /^(2(?:\.4)?ghz|5ghz|6ghz)(?:-[a-z0-9]+)?$/;
const NAMED_BYTES =
  /^(?:tx([:=])(0|[1-9]\d*)[,/]rx\1(0|[1-9]\d*)|rx([:=])(0|[1-9]\d*)[,/]tx\4(0|[1-9]\d*))$/;
const MAC =
  /^([0-9a-f]{2})([:-])([0-9a-f]{2})\2([0-9a-f]{2})\2([0-9a-f]{2})\2([0-9a-f]{2})\2([0-9a-f]{2})$/i;
const OCTET = '(?:0|[1-9]\\d?|1\\d\\d|2[0-4]\\d|25[0-5])';
const IPV4 = new RegExp(`^${OCTET}(?:\\.${OCTET}){3}$`);
const INTERFACE_NAME = /^(?!.*\p{Cc})[\s\S]{1,64}$/u;
const SESSION_TYPE = /-in$/i;
const sessionInterface = (row: Record<string, unknown>) =>
  (typeof row.type === 'string' && SESSION_TYPE.test(row.type)) ||
  (typeof row.name === 'string' && /^<.*>$/u.test(row.name));
const INTERFACE_ID = /^\*[0-9A-F]+$/i;

const record = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

/** A decimal string, or nothing. JSON numbers are ignored: a GET answer is text. */
function integerString(value: unknown, pattern: RegExp): number | null {
  if (typeof value !== 'string' || !pattern.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

const natural = (value: unknown) => integerString(value, NATURAL);

/**
 * RouterOS uptime, for example `1d7h44m20s`. A bare number is not this print, so it is unknown.
 * `540ms` is zero whole seconds. `0s` is a measured zero.
 */
export function parseDuration(value: unknown): number | null {
  if (typeof value !== 'string' || value.length === 0 || value === 'never') return null;
  const match = DURATION.exec(value);
  if (!match) return null;
  const [, weeks, days, hours, minutes, seconds, milliseconds] = match;
  if (!weeks && !days && !hours && !minutes && !seconds && !milliseconds) return null;
  const total =
    Number(weeks ?? 0) * 604_800 +
    Number(days ?? 0) * 86_400 +
    Number(hours ?? 0) * 3_600 +
    Number(minutes ?? 0) * 60 +
    Number(seconds ?? 0) +
    Math.floor(Number(milliseconds ?? 0) / 1000);
  return Number.isSafeInteger(total) ? total : null;
}

function bandToken(token: string): '2.4' | '5' | '6' | null {
  const match = BAND_TOKEN.exec(token.trim().toLowerCase());
  if (!match) return null;
  if (match[1] === '5ghz') return '5';
  if (match[1] === '6ghz') return '6';
  return '2.4';
}

/**
 * One band, or unknown. A comma-separated print is the documented form; an array of strings is
 * accepted too. Any token that is not a band, or more than one distinct band (multi-link), is
 * unknown: a client has one band slot and is not split.
 */
export function parseBand(value: unknown): '2.4' | '5' | '6' | null {
  const tokens =
    typeof value === 'string'
      ? value.split(',')
      : Array.isArray(value) && value.every((item) => typeof item === 'string')
        ? value
        : null;
  if (!tokens) return null;
  const bands = tokens
    .map((token) => token.trim())
    .filter((token) => token.length > 0)
    .map((token) => bandToken(token));
  const first = bands[0];
  if (!first || bands.some((band) => band !== first)) return null;
  return first;
}

/** Safe integer or decimal string. Used only inside a `bytes` object, where both are named. */
function byteCount(value: unknown): number | null {
  if (typeof value === 'number') return Number.isSafeInteger(value) && value >= 0 ? value : null;
  return natural(value);
}

/**
 * `bytes` as the wifi manual names it: `tx` toward the client and `rx` from the client. A named
 * string (`tx:N,rx:N`, `tx:N/rx:N` or `tx=N,rx=N`, either order) or an object with exactly those
 * two keys. A bare pair such as `80,20` is unknown.
 */
export function parseBytes(value: unknown): { tx: number; rx: number } | null {
  if (typeof value === 'string') {
    const match = NAMED_BYTES.exec(value);
    if (!match) return null;
    const tx = Number(match[2] ?? match[6]);
    const rx = Number(match[3] ?? match[5]);
    if (!Number.isSafeInteger(tx) || !Number.isSafeInteger(rx)) return null;
    return { tx, rx };
  }
  const entry = record(value);
  if (!entry) return null;
  const keys = Object.keys(entry).sort();
  if (keys.length !== 2 || keys[0] !== 'rx' || keys[1] !== 'tx') return null;
  const tx = byteCount(entry.tx);
  const rx = byteCount(entry.rx);
  return tx === null || rx === null ? null : { tx, rx };
}

/**
 * Signal in dBm as the access point receives it, from -127 to 0. `0` is kept. A wireless
 * `signal-strength` may be `-52dBm@6Mbps` or `{ strength }`; the rate is ignored.
 */
export function parseSignal(value: unknown): number | null {
  const entry = record(value);
  const raw = entry ? entry.strength : value;
  if (typeof raw !== 'string') return null;
  const labeled = /^(-?(?:0|[1-9]\d*))dBm(?:@.+)?$/i.exec(raw);
  const text = labeled?.[1] ?? (INTEGER.test(raw) ? raw : null);
  if (text === null) return null;
  const parsed = Number(text);
  return Number.isSafeInteger(parsed) && parsed >= -127 && parsed <= 0 ? parsed : null;
}

export function parseMac(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const match = MAC.exec(value);
  if (!match) return null;
  return [match[1], match[3], match[4], match[5], match[6], match[7]].join(':').toLowerCase();
}

const plainText = (value: unknown, max: number): string | null => {
  if (typeof value !== 'string') return null;
  const text = value
    .replaceAll(/\p{Cc}/gu, '')
    .trim()
    .slice(0, max);
  return text || null;
};

const flag = (value: unknown): boolean | null => {
  if (value === 'true' || value === 'yes') return true;
  if (value === 'false' || value === 'no') return false;
  return null;
};

const interfaceName = (value: unknown) =>
  typeof value === 'string' && INTERFACE_NAME.test(value) ? value : null;

const interfaceId = (value: unknown) =>
  typeof value === 'string' && INTERFACE_ID.test(value) ? value.toUpperCase() : null;

export type MikroTikSummary = {
  version: string | null;
  uptimeSeconds: number | null;
  interfaces:
    | { name: string; up: boolean | null; rxBytes: number | null; txBytes: number | null }[]
    | null;
  /** `system resource` or `interface` when that section could not be read. */
  notRead: string[];
};

/** `/system/resource`. One object. Version and uptime may each be unknown without failing. */
export function parseResource(body: unknown): {
  version: string | null;
  uptimeSeconds: number | null;
} {
  const row = record(body);
  if (!row) throw new MikroTikInvalid();
  return { version: plainText(row.version, 64), uptimeSeconds: parseDuration(row.uptime) };
}

function interfaceList(body: unknown): Record<string, unknown>[] {
  if (!Array.isArray(body)) throw new MikroTikInvalid();
  if (body.length > MAX_INTERFACES) throw new MikroTikTooMany();
  return body.map((item) => {
    const row = record(item);
    if (!row) throw new MikroTikInvalid();
    return row;
  });
}

/** Running, and not disabled. An unreadable flag is unknown, not down. */
function interfaceUp(row: Record<string, unknown>): boolean | null {
  if (Object.hasOwn(row, 'running') && flag(row.running) === null) return null;
  if (Object.hasOwn(row, 'disabled') && flag(row.disabled) === null) return null;
  const running = Object.hasOwn(row, 'running') ? flag(row.running) : null;
  const disabled = Object.hasOwn(row, 'disabled') ? flag(row.disabled) === true : false;
  if (running === null) return null;
  return running && !disabled;
}

/** `/interface` for the summary. Counters stay on the router's side. */
export function parseInterfaceSummary(body: unknown): NonNullable<MikroTikSummary['interfaces']> {
  const rows = interfaceList(body).filter((row) => !sessionInterface(row));
  const found = new Map<string, NonNullable<MikroTikSummary['interfaces']>[number]>();
  for (const row of rows) {
    const name = interfaceName(row.name);
    if (!name) continue;
    const key = interfaceId(row['.id']) ?? `name:${name}`;
    if (found.has(key)) continue;
    found.set(key, {
      name,
      up: interfaceUp(row),
      rxBytes: natural(row['rx-byte']),
      txBytes: natural(row['tx-byte']),
    });
  }
  if (rows.length > 0 && found.size === 0) throw new MikroTikInvalid();
  return [...found.values()];
}

/**
 * `/interface` for a counter sample. `.id` is the device, so a replaced interface is not the old
 * one. How long the interface has been up is not in this print, so `upSeconds` stays null.
 */
export function parseInterfaceCounters(body: unknown): NetworkInterfaceCounters[] {
  const rows = interfaceList(body).filter((row) => !sessionInterface(row));
  const found = new Map<string, NetworkInterfaceCounters>();
  for (const row of rows) {
    const device = interfaceId(row['.id']);
    const name = interfaceName(row.name);
    const rxBytes = natural(row['rx-byte']);
    const txBytes = natural(row['tx-byte']);
    if (!device || !name || rxBytes === null || txBytes === null || found.has(device)) continue;
    found.set(device, { name, device, upSeconds: null, rxBytes, txBytes });
  }
  if (rows.length > 0 && found.size === 0) throw new MikroTikInvalid();
  return [...found.values()];
}

export type MikroTikStation = {
  mac: string;
  interfaceName: string | null;
  /**
   * Wifi: true only when `authorized` is true or yes. Wireless: true for a row that is not another
   * access point, because that table lists clients connected now.
   */
  online: boolean;
  /** Wifi row with no readable `authorized`. Wireless rows do not use this. */
  presenceUnknown: boolean;
  band: '2.4' | '5' | '6' | null;
  signalDbm: number | null;
  connectedSeconds: number | null;
  /** Smaller is more recent. Null when the row does not say. */
  lastActivitySeconds: number | null;
  /** Access-point transmit bytes: what the client downloaded. Null when `bytes` is not readable. */
  downloadBytes: number | null;
  /** Access-point receive bytes: what the client uploaded. */
  uploadBytes: number | null;
};

function stationFrom(
  row: Record<string, unknown>,
  kind: 'wifi' | 'wireless',
): MikroTikStation | 'skip' | null {
  if (kind === 'wireless') {
    if (!Object.hasOwn(row, 'ap')) return null;
    const peer = flag(row.ap);
    if (peer === null) return null;
    if (peer) return 'skip';
  }
  const mac = parseMac(row['mac-address']);
  if (!mac) return null;
  const bytes = Object.hasOwn(row, 'bytes') ? parseBytes(row.bytes) : null;
  // Wifi does not treat table membership as online. Wireless does: the registration table is "the
  // clients connected to an access point" (RouterOS 7.26 wireless registration-table). `ap` true
  // was already skipped. That menu has no `authorized`.
  const authorized =
    kind === 'wifi' && Object.hasOwn(row, 'authorized') ? flag(row.authorized) : null;
  return {
    mac,
    interfaceName: interfaceName(row.interface),
    online: kind === 'wireless' || authorized === true,
    presenceUnknown: kind === 'wifi' && authorized === null,
    band: kind === 'wifi' ? parseBand(row.band) : null,
    signalDbm: parseSignal(kind === 'wifi' ? row.signal : row['signal-strength']),
    connectedSeconds: parseDuration(row.uptime),
    lastActivitySeconds: kind === 'wifi' ? parseDuration(row['last-activity']) : null,
    downloadBytes: bytes ? bytes.tx : null,
    uploadBytes: bytes ? bytes.rx : null,
  };
}

const fresher = (next: number | null, held: number | null) =>
  next !== null && (held === null || next < held);

/**
 * One registration table. Wireless rows whose `ap` is true are peers, not clients. The first 1,024
 * stations are kept; a later row replaces one only when its `last-activity` is more recent.
 */
export function parseStations(body: unknown, kind: 'wifi' | 'wireless') {
  if (!Array.isArray(body)) throw new MikroTikInvalid();
  const stations = new Map<string, MikroTikStation>();
  let unreadable = 0;
  let truncated = false;
  for (const item of body) {
    const row = record(item);
    const station = row ? stationFrom(row, kind) : null;
    if (!row || station === null) {
      unreadable += 1;
      continue;
    }
    if (station === 'skip') continue;
    const held = stations.get(station.mac);
    if (!held && stations.size >= MAX_CLIENTS) {
      truncated = true;
      continue;
    }
    if (!held || fresher(station.lastActivitySeconds, held.lastActivitySeconds))
      stations.set(station.mac, station);
  }
  return { stations: [...stations.values()], unreadable, truncated };
}

export type MikroTikLease = { hostname: string | null; address: string | null };

/** Bound leases only. The hardware address is `active-mac-address`, then `mac-address`. */
export function parseLeases(body: unknown): Map<string, MikroTikLease> {
  if (!Array.isArray(body)) throw new MikroTikInvalid();
  const found = new Map<string, MikroTikLease>();
  for (const item of body) {
    const row = record(item);
    if (!row || row.status !== 'bound') continue;
    const mac = parseMac(row['active-mac-address']) ?? parseMac(row['mac-address']);
    if (!mac) continue;
    const hostname = plainText(row['host-name'], 64);
    const address =
      typeof row['active-address'] === 'string' && IPV4.test(row['active-address'])
        ? row['active-address']
        : null;
    const held = found.get(mac);
    found.set(mac, {
      hostname: held?.hostname ?? hostname,
      address: held?.address ?? address,
    });
  }
  return found;
}

const SUMMARY_KEYS = new Set(['version', 'uptimeSeconds', 'interfaces', 'notRead']);
const INTERFACE_KEYS = new Set(['name', 'up', 'rxBytes', 'txBytes']);
const NOT_READ = new Set(['system resource', 'interface']);

/** A number the adapter stored. The router's own answers are strings and use `natural`. */
const storedNatural = (value: unknown) =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;

const nullable = <T>(value: unknown, read: (value: unknown) => T | null): T | null => {
  if (value === null) return null;
  const parsed = read(value);
  if (parsed === null) throw new MikroTikInvalid();
  return parsed;
};

/** The adapter's own summary, checked again before it is shown. Extra keys are rejected. */
export function parseSummary(value: unknown): MikroTikSummary | null {
  try {
    const data = record(value);
    if (
      !data ||
      SUMMARY_KEYS.size !== Object.keys(data).length ||
      Object.keys(data).some((key) => !SUMMARY_KEYS.has(key))
    )
      return null;
    const interfaces =
      data.interfaces === null
        ? null
        : interfaceList(data.interfaces).map((entry) => {
            if (Object.keys(entry).some((key) => !INTERFACE_KEYS.has(key)))
              throw new MikroTikInvalid();
            const name = interfaceName(entry.name);
            if (!name || (entry.up !== null && typeof entry.up !== 'boolean'))
              throw new MikroTikInvalid();
            return {
              name,
              up: entry.up as boolean | null,
              rxBytes: nullable(entry.rxBytes, storedNatural),
              txBytes: nullable(entry.txBytes, storedNatural),
            };
          });
    if (!Array.isArray(data.notRead) || data.notRead.length > 8) throw new MikroTikInvalid();
    const notRead = data.notRead.map((item) => {
      if (typeof item !== 'string' || !NOT_READ.has(item)) throw new MikroTikInvalid();
      return item;
    });
    return {
      version: nullable(data.version, (item) => plainText(item, 64)),
      uptimeSeconds: nullable(data.uptimeSeconds, storedNatural),
      interfaces,
      notRead,
    };
  } catch {
    return null;
  }
}
