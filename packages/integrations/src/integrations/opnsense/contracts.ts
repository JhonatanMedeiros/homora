/**
 * Parsers for the OPNsense 26.7 reads Homora uses. Field names come from the 26.7.11 tag
 * of opnsense/core and from FreeBSD 14.3.0 `netstat` (`usr.bin/netstat/if.c`), which
 * `interface show interfaces` runs as `netstat -i -n -W -b -d --libxo json`. A virtual
 * 26.7 image on FreeBSD 15.1 used the same names. A missing or out-of-range value is left
 * out. Addresses that only identify a row are never copied.
 */
export const MAX_INTERFACES = 64;
export const MAX_NEIGHBORS = 2000;
export const MAX_LEASES = 2000;
export const MAX_CLIENTS = 1000;

/** An answer that does not have the documented shape. The message never carries its content. */
export class OpnSenseInvalid extends Error {
  constructor() {
    super('Invalid OPNsense response.');
    this.name = 'OpnSenseInvalid';
  }
}

const record = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new OpnSenseInvalid();
  return value as Record<string, unknown>;
};

const text = (value: unknown, max: number): string | null =>
  typeof value === 'string'
    ? value
        .replaceAll(/\p{Cc}/gu, '')
        .trim()
        .slice(0, max) || null
    : null;

/** Counts and byte totals. A value JavaScript cannot hold exactly is not a reading. */
const natural = (value: unknown): number | null => {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) return value;
  if (typeof value !== 'string' || !/^(?:0|[1-9]\d*)$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
};

const DEVICE = /^[A-Za-z][A-Za-z0-9_.-]{0,14}$/;
const MAC = /^[0-9a-f]{2}(?::[0-9a-f]{2}){5}$/i;
const MAC_ANY = /^[0-9a-f]{2}(?:[:-][0-9a-f]{2}){5}$/i;
const IPV4 = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/;
const IPV6 = /^[0-9a-f:]{2,45}$/i;
const PRODUCT = /^OPNsense [0-9][0-9A-Za-z._-]{0,40}$/;
const DUID = /^[0-9a-f]{2}(?::[0-9a-f]{2}){3,31}$/i;

const isAddressLike = (value: string) => {
  const base = value.split('%')[0] ?? value;
  return IPV4.test(value) || MAC_ANY.test(value) || (base.includes(':') && IPV6.test(base));
};

/** Unicode description without control characters, up to 64 chars, never an IP or MAC. */
const interfaceLabel = (value: unknown): string | null => {
  if (typeof value !== 'string' || /\p{Cc}/u.test(value)) return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 64 || isAddressLike(trimmed)) return null;
  return trimmed;
};

/** A FreeBSD interface name. An address is never one, even when it looks short enough. */
export const deviceName = (value: unknown): string | null => {
  if (typeof value !== 'string' || !DEVICE.test(value)) return null;
  if (value.includes(':') || IPV4.test(value) || MAC.test(value)) return null;
  return value;
};

const hardwareAddress = (value: unknown): string | null => {
  const found = text(value, 17);
  return found && MAC.test(found) ? found.toLowerCase() : null;
};

const addressOf = (value: unknown): string | null => {
  const found = text(value, 45);
  if (!found || found.includes('%')) return null;
  if (IPV4.test(found)) return found;
  if (found.includes(':') && IPV6.test(found) && !MAC.test(found)) return found;
  return null;
};

const linkLocal = (address: string) => /^fe[89ab][0-9a-f]:/i.test(address);
const addressRank = (address: string) => (address.includes(':') ? (linkLocal(address) ? 0 : 1) : 2);

/** `system_information`: the product line only. The hostname is not kept. */
export function parseProductVersion(data: unknown): string | null {
  const versions = record(data).versions;
  if (!Array.isArray(versions)) throw new OpnSenseInvalid();
  return PRODUCT.test(String(versions[0] ?? '')) ? String(versions[0]) : null;
}

/**
 * `system_time`: the English uptime `formatUptime` builds (`%d day(s), HH:MM:SS` or `HH:MM:SS`).
 * A translated string is unknown, not zero.
 */
export function parseUptime(data: unknown): number | null {
  const raw = record(data).uptime;
  if (!Object.hasOwn(record(data), 'uptime')) throw new OpnSenseInvalid();
  const value = text(raw, 80);
  if (!value) return null;
  const clock = /^(?:(\d+) days?, )?(\d{2}):(\d{2}):(\d{2})$/.exec(value);
  if (!clock) return null;
  const days = Number(clock[1] ?? 0);
  const hours = Number(clock[2]);
  const minutes = Number(clock[3]);
  const seconds = Number(clock[4]);
  if (hours > 23 || minutes > 59 || seconds > 59) return null;
  const total = days * 86_400 + hours * 3600 + minutes * 60 + seconds;
  return Number.isSafeInteger(total) ? total : null;
}

export type FirewallStates = { current: number; limit: number };

/** `pf_states`: `current` and `limit` are the second words of the two `pfctl` lines, as strings. */
export function parseStates(data: unknown): FirewallStates | null {
  const body = record(data);
  if (body.result === 'failed') return null;
  const current = natural(body.current);
  const limit = natural(body.limit);
  if (current === null || limit === null) throw new OpnSenseInvalid();
  return { current, limit };
}

export type OpnSenseInterface = {
  /** Description when the firewall has one, otherwise the device. */
  name: string;
  device: string;
  rxBytes: number;
  txBytes: number;
};

const described = /^\[([^\]]+)] \([^)]+\) \/ /;
/** `netstat` marks the link row this way, with or without a MAC in `address`. */
const LINK_NETWORK = /^<Link#\d+>$/;
/** Loopback and packet filters. A tunnel or a NIC without a MAC is not one of these. */
const HIDDEN_DEVICE = /^(?:lo|enc|pflog|pfsync)/;

export type OpnSenseStatisticsReading = {
  interfaces: OpnSenseInterface[];
  truncated: boolean;
};

/**
 * One row per device that has a link row. On FreeBSD 15.1 the address rows are
 * per-address counters, smaller than the link row, and must not be added. The link row
 * is the one whose `network` is `<Link#N>`, which matches `netstat -ibn`. It may repeat
 * the device name where a MAC would be, as PPPoE and WireGuard do. `lo*`, `enc*`,
 * `pflog*` and `pfsync*` are skipped by device name. The address stays in the key and
 * in `address`, and neither is copied. Devices are counted after filtering `<Link#N>`
 * and cut at `MAX_INTERFACES`, while the 1 MiB body cap bounds the raw response.
 */
export function parseStatisticsReading(data: unknown): OpnSenseStatisticsReading {
  const statistics = record(record(data).statistics);
  const devices = new Map<string, OpnSenseInterface>();
  for (const [key, node] of Object.entries(statistics)) {
    const body =
      node && typeof node === 'object' && !Array.isArray(node)
        ? (node as Record<string, unknown>)
        : null;
    const device = deviceName(body?.name);
    const rxBytes = natural(body?.['received-bytes']);
    const txBytes = natural(body?.['sent-bytes']);
    const network = typeof body?.network === 'string' ? body.network.trim() : '';
    if (
      !device ||
      HIDDEN_DEVICE.test(device) ||
      !LINK_NETWORK.test(network) ||
      rxBytes === null ||
      txBytes === null
    )
      continue;
    if (devices.has(device)) continue;
    const label = interfaceLabel(described.exec(key)?.[1]);
    const name = label && label !== device ? label : device;
    devices.set(device, { name, device, rxBytes, txBytes });
  }
  const sorted = [...devices.values()].sort((a, b) => a.device.localeCompare(b.device));
  const truncated = sorted.length > MAX_INTERFACES;
  return { interfaces: sorted.slice(0, MAX_INTERFACES), truncated };
}

export function parseStatistics(data: unknown): OpnSenseInterface[] {
  return parseStatisticsReading(data).interfaces;
}

/** MAC addresses of the firewall's own interfaces from `get_interface_statistics`. */
export function parseOwnMacs(data: unknown): Set<string> {
  const statistics = record(record(data).statistics);
  const macs = new Set<string>();
  for (const node of Object.values(statistics)) {
    const body =
      node && typeof node === 'object' && !Array.isArray(node)
        ? (node as Record<string, unknown>)
        : null;
    const network = typeof body?.network === 'string' ? body.network.trim() : '';
    if (!LINK_NETWORK.test(network)) continue;
    const mac = hardwareAddress(body?.address);
    if (mac) macs.add(mac);
  }
  return macs;
}

export type OpnSenseNeighbor = {
  mac: string;
  address: string | null;
  hostname: string | null;
};

/** `get_arp` without `resolve`. An expired entry is not a current neighbor. The vendor is not kept. */
export function parseArp(data: unknown): OpnSenseNeighbor[] {
  if (!Array.isArray(data) || data.length > MAX_NEIGHBORS) throw new OpnSenseInvalid();
  return data.flatMap((item): OpnSenseNeighbor[] => {
    const entry =
      item && typeof item === 'object' && !Array.isArray(item)
        ? (item as Record<string, unknown>)
        : null;
    const mac = hardwareAddress(entry?.mac);
    if (!entry || !mac || entry.expired === true) return [];
    return [{ mac, address: addressOf(entry.ip), hostname: text(entry.hostname, 253) }];
  });
}

/** `get_ndp`. Incomplete rows are already absent. There is no host name in this table. */
export function parseNdp(data: unknown): OpnSenseNeighbor[] {
  if (!Array.isArray(data) || data.length > MAX_NEIGHBORS) throw new OpnSenseInvalid();
  return data.flatMap((item): OpnSenseNeighbor[] => {
    const entry =
      item && typeof item === 'object' && !Array.isArray(item)
        ? (item as Record<string, unknown>)
        : null;
    const mac = hardwareAddress(entry?.mac);
    if (!entry || !mac) return [];
    return [{ mac, address: addressOf(entry.ip), hostname: null }];
  });
}

export type OpnSenseLease = {
  mac: string | null;
  duid: string | null;
  address: string | null;
  hostname: string | null;
};

/**
 * `leases4/search` and `leases6/search`: `rows` from `searchRecordsetBase`. `state === 0` is an
 * active lease in Kea, which is not presence. `mac_info` is an OUI lookup and is not read.
 */
export function parseLeases(data: unknown): OpnSenseLease[] {
  const rows = record(data).rows;
  if (!Array.isArray(rows) || rows.length > MAX_LEASES) throw new OpnSenseInvalid();
  return rows.flatMap((item): OpnSenseLease[] => {
    const entry =
      item && typeof item === 'object' && !Array.isArray(item)
        ? (item as Record<string, unknown>)
        : null;
    if (!entry || entry.state !== 0) return [];
    const duid = text(entry.duid, 96);
    return [
      {
        mac: hardwareAddress(entry.hwaddr),
        duid: duid && DUID.test(duid) ? duid.toLowerCase() : null,
        address: addressOf(entry.address),
        hostname: text(entry.hostname, 253),
      },
    ];
  });
}

export type OpnSenseSummary = {
  version: string | null;
  uptimeSeconds: number | null;
  states: FirewallStates | null;
  interfaces: OpnSenseInterface[] | null;
  /** True when the firewall reported more interfaces than `MAX_INTERFACES`. */
  interfacesTruncated?: boolean;
  /** Which of the summary reads failed, as fixed tokens. */
  notRead: readonly string[];
};

const READS = new Set(['version', 'uptime', 'states', 'interfaces']);

/** The adapter's own output, checked again where it is displayed. */
export function parseSummary(value: unknown): OpnSenseSummary | null {
  try {
    const data = record(value);
    const interfaces = data.interfaces;
    const states = data.states;
    const notRead = data.notRead;
    if (!Array.isArray(notRead) || notRead.length > READS.size) throw new OpnSenseInvalid();
    if (data.interfacesTruncated !== undefined && typeof data.interfacesTruncated !== 'boolean')
      throw new OpnSenseInvalid();
    const storedInterfaces = interfaces === null ? null : parseStoredInterfaces(interfaces);
    return {
      version: data.version === null ? null : parseProductText(data.version),
      uptimeSeconds: data.uptimeSeconds === null ? null : requiredNatural(data.uptimeSeconds),
      states: states === null ? null : parseStoredStates(states),
      interfaces: storedInterfaces ? storedInterfaces.interfaces : null,
      interfacesTruncated:
        (storedInterfaces?.truncated ?? false) || data.interfacesTruncated === true,
      notRead: notRead.map((item) => {
        if (typeof item !== 'string' || !READS.has(item)) throw new OpnSenseInvalid();
        return item;
      }),
    };
  } catch {
    return null;
  }
}

function parseProductText(value: unknown): string {
  const found = text(value, 64);
  if (!found || !PRODUCT.test(found)) throw new OpnSenseInvalid();
  return found;
}

function requiredNatural(value: unknown): number {
  const found = natural(value);
  if (found === null) throw new OpnSenseInvalid();
  return found;
}

function parseStoredStates(value: unknown): FirewallStates {
  const body = record(value);
  const current = natural(body.current);
  const limit = natural(body.limit);
  if (current === null || limit === null) throw new OpnSenseInvalid();
  return { current, limit };
}

function parseStoredInterfaces(value: unknown): OpnSenseStatisticsReading {
  if (!Array.isArray(value)) throw new OpnSenseInvalid();
  const truncated = value.length > MAX_INTERFACES;
  const interfaces = value.slice(0, MAX_INTERFACES).map((item) => {
    const entry = record(item);
    const name = interfaceLabel(entry.name);
    const device = deviceName(entry.device);
    const rxBytes = natural(entry.rxBytes);
    const txBytes = natural(entry.txBytes);
    if (!name || !device || rxBytes === null || txBytes === null) throw new OpnSenseInvalid();
    return { name, device, rxBytes, txBytes };
  });
  return { interfaces, truncated };
}

/** One address per device: IPv4, then a global IPv6 address, then a link-local one. */
export function preferAddress(current: string | null, next: string | null): string | null {
  if (!next) return current;
  if (!current) return next;
  return addressRank(next) > addressRank(current) ? next : current;
}
