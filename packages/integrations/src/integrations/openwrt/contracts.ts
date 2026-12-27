/**
 * Parsers for the ubus answers Homora reads from OpenWrt. Field names are those of the sources
 * OpenWrt 25.12.7 is built from (see the fixtures). Everything is bounded, only the listed fields
 * are kept, and a value that is missing or out of range is left out rather than interpreted.
 */
import { parseRouterPorts, type RouterPorts } from '@homora/shared';

export const MAX_INTERFACES = 64;
export const MAX_NETWORK_DEVICES = 512;
/** Wireless interfaces read one by one; more are reported as a gap. */
export const MAX_WIRELESS = 16;
export const MAX_STATIONS = 1024;
export const MAX_LEASES = 2000;

/** An answer that does not have the documented shape. The message never carries its content. */
export class OpenWrtInvalid extends Error {
  constructor() {
    super('Invalid OpenWrt response.');
    this.name = 'OpenWrtInvalid';
  }
}

export const record = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new OpenWrtInvalid();
  return value as Record<string, unknown>;
};
const list = (value: unknown, max: number): unknown[] => {
  if (!Array.isArray(value) || value.length > max) throw new OpenWrtInvalid();
  return value;
};
export const optionalRecord = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

const text = (value: unknown, max: number): string | null =>
  typeof value === 'string'
    ? value
        .replaceAll(/\p{Cc}/gu, '')
        .trim()
        .slice(0, max) || null
    : null;
/** Counts and byte totals: larger than JavaScript can hold exactly is not a reading. */
const natural = (value: unknown): number | null =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;

/** A Linux interface name, the only kind of value ever sent back to the router. */
const DEVICE_NAME = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,14}$/;
export const deviceName = (value: unknown) =>
  typeof value === 'string' && DEVICE_NAME.test(value) ? value : null;

const MAC = /^[0-9a-f]{2}(?::[0-9a-f]{2}){5}$/i;
const hardwareAddress = (value: unknown) =>
  typeof value === 'string' && MAC.test(value) ? value.toLowerCase() : null;

/** `system board`: only the release version. The host name and model are not kept. */
export const parseVersion = (data: unknown): string | null =>
  text(optionalRecord(record(data).release)?.version, 64);

/** `system info`: seconds since the router started. */
export const parseUptime = (data: unknown): number | null => natural(record(data).uptime);

export type OpenWrtInterface = {
  name: string;
  up: boolean;
  device: string | null;
  /** The device under a tunnel such as PPPoE, where its cable is. */
  physicalDevice: string | null;
  defaultRoute: boolean;
  upSeconds: number | null;
};

/** A route to everywhere. Its next hop is an address, and not read. */
const isDefaultRoute = (value: unknown) => {
  const route = optionalRecord(value);
  return route?.mask === 0 && (route.target === '0.0.0.0' || route.target === '::');
};

/** `network.interface dump`: addresses and neighbours in it are not read, only default routes. */
export function parseInterfaces(data: unknown): OpenWrtInterface[] {
  const found = new Map<string, OpenWrtInterface>();
  for (const item of list(record(data).interface, MAX_INTERFACES)) {
    const entry = record(item);
    const name = text(entry.interface, 32);
    if (!name || typeof entry.up !== 'boolean') throw new OpenWrtInvalid();
    if (name === 'loopback') continue;
    found.set(name, {
      name,
      up: entry.up,
      device: deviceName(entry.l3_device) ?? deviceName(entry.device),
      physicalDevice: deviceName(entry.device),
      defaultRoute: Array.isArray(entry.route) && entry.route.some(isDefaultRoute),
      upSeconds: entry.up ? natural(entry.uptime) : null,
    });
  }
  return [...found.values()];
}

export type OpenWrtCounters = { rxBytes: number; txBytes: number };

/** `network.device status` without a name: every present device, keyed by its name. */
export function parseCounters(data: unknown): Map<string, OpenWrtCounters> {
  const entries = Object.entries(record(data));
  if (entries.length > MAX_NETWORK_DEVICES) throw new OpenWrtInvalid();
  const counters = new Map<string, OpenWrtCounters>();
  for (const [name, value] of entries) {
    const statistics = optionalRecord(optionalRecord(value)?.statistics);
    const rxBytes = natural(statistics?.rx_bytes);
    const txBytes = natural(statistics?.tx_bytes);
    if (rxBytes !== null && txBytes !== null) counters.set(name, { rxBytes, txBytes });
  }
  return counters;
}

export type OpenWrtDevice = {
  type: string | null;
  devtype: string | null;
  present: boolean;
  up: boolean | null;
  carrier: boolean | null;
  speedMbps: number | null;
  /** The CPU interface a DSA port hangs from. */
  conduit: string | null;
  parent: string | null;
  vid: number | null;
  members: string[];
  vlans: { id: number; ports: string[] }[];
};

const flag = (value: unknown): boolean | null => (typeof value === 'boolean' ? value : null);
/** Lenient: these only describe a device, and what is not the expected kind is left out. */
const items = (value: unknown): unknown[] =>
  Array.isArray(value) ? value.slice(0, MAX_NETWORK_DEVICES) : [];
const deviceNames = (value: unknown, read: (item: unknown) => unknown = (item) => item) =>
  items(value).flatMap((item) => deviceName(read(item)) ?? []);

/** `1000F` or `100H`: Mbit/s and the duplex, which `F` does not prove, so only the rate is kept. */
function speedOf(value: unknown) {
  const match = typeof value === 'string' ? /^([1-9]\d{0,6})[FH]$/.exec(value) : null;
  return match ? Number(match[1]) : null;
}

/** A bridge VLAN member is its name and, after a colon, its tagging. */
const untagged = (item: unknown) => (typeof item === 'string' ? item.split(':')[0] : null);

/** `network.device status` again, for what tells the router's ports apart. No address is kept. */
export function parseDevices(data: unknown): Map<string, OpenWrtDevice> {
  const entries = Object.entries(record(data));
  if (entries.length > MAX_NETWORK_DEVICES) throw new OpenWrtInvalid();
  const devices = new Map<string, OpenWrtDevice>();
  for (const [name, value] of entries) {
    const entry = optionalRecord(value);
    if (!entry) continue;
    devices.set(name, {
      type: text(entry.type, 32),
      devtype: text(entry.devtype, 32),
      present: entry.present !== false,
      up: flag(entry.up),
      carrier: flag(entry.carrier),
      speedMbps: speedOf(entry.speed),
      conduit: deviceName(entry.conduit),
      parent: deviceName(entry.parent),
      vid: natural(entry.vid),
      members: deviceNames(entry['bridge-members']),
      vlans: items(entry['bridge-vlans']).flatMap((row) => {
        const vlan = optionalRecord(row);
        const id = natural(vlan?.id);
        return vlan && id !== null ? [{ id, ports: deviceNames(vlan.ports, untagged) }] : [];
      }),
    });
  }
  return devices;
}

/** `iwinfo devices`. A name the host could not send back is counted as unreadable. */
export function parseWirelessDevices(data: unknown): { names: string[]; unreadable: number } {
  const all = list(record(data).devices, 256);
  const names = [...new Set(all.map((item) => deviceName(item)))].filter((name) => name !== null);
  return { names, unreadable: all.length - names.length };
}

export type OpenWrtWireless = {
  accessPoint: boolean;
  ssid: string | null;
  band: '2.4' | '5' | '6' | null;
};

/** The band of a centre frequency in MHz. */
function bandOf(frequency: unknown): OpenWrtWireless['band'] {
  if (typeof frequency !== 'number') return null;
  if (frequency >= 2400 && frequency <= 2500) return '2.4';
  if (frequency >= 5150 && frequency < 5925) return '5';
  return frequency >= 5925 && frequency <= 7125 ? '6' : null;
}

/** `iwinfo info`: `Master` is an access point, `Master (VLAN)` one of its VLAN interfaces. */
export function parseWireless(data: unknown): OpenWrtWireless {
  const info = record(data);
  if (typeof info.mode !== 'string') throw new OpenWrtInvalid();
  return {
    accessPoint: info.mode === 'Master' || info.mode === 'Master (VLAN)',
    ssid: text(info.ssid, 32),
    band: bandOf(info.frequency),
  };
}

export type OpenWrtStation = {
  mac: string;
  /** Null when the router does not say whether the station completed authorization. */
  authorized: boolean | null;
  signalDbm: number | null;
  inactiveMs: number;
  /** Seconds since it associated; its byte counters start there. */
  connectedSeconds: number | null;
  /** Bytes the access point received from and sent to the station; null when not reported. */
  rxBytes: number | null;
  txBytes: number | null;
};

/** `iwinfo assoclist`: signal is in dBm, and zero means the driver did not report one. */
export function parseStations(data: unknown): {
  stations: OpenWrtStation[];
  unreadable: number;
} {
  const rows = list(record(data).results, MAX_STATIONS);
  const stations = rows.flatMap((row): OpenWrtStation[] => {
    const entry = optionalRecord(row);
    const mac = hardwareAddress(entry?.mac);
    if (!entry || !mac) return [];
    const signal = entry.signal;
    return [
      {
        mac,
        authorized: typeof entry.authorized === 'boolean' ? entry.authorized : null,
        signalDbm:
          typeof signal === 'number' && Number.isInteger(signal) && signal >= -127 && signal < 0
            ? signal
            : null,
        inactiveMs: natural(entry.inactive) ?? Number.MAX_SAFE_INTEGER,
        connectedSeconds: natural(entry.connected_time),
        rxBytes: natural(optionalRecord(entry.rx)?.bytes),
        txBytes: natural(optionalRecord(entry.tx)?.bytes),
      },
    ];
  });
  return { stations, unreadable: rows.length - stations.length };
}

export type OpenWrtLease = { mac: string; hostname: string | null; address: string | null };

/** `luci-rpc getDHCPLeases`: an address handed out, which says nothing about being connected. */
export function parseLeases(data: unknown): OpenWrtLease[] {
  const { dhcp_leases: v4, dhcp6_leases: v6 } = record(data);
  const rows = [
    ...list(v4 ?? [], MAX_LEASES).map((row) => ({ row, field: 'ipaddr' })),
    ...list(v6 ?? [], MAX_LEASES).map((row) => ({ row, field: 'ip6addr' })),
  ];
  return rows.flatMap(({ row, field }): OpenWrtLease[] => {
    const entry = optionalRecord(row);
    const mac = hardwareAddress(entry?.macaddr);
    if (!entry || !mac) return [];
    const address = text(entry[field], 64);
    return [
      {
        mac,
        hostname: text(entry.hostname, 253),
        address: address && address.length <= 45 ? address : null,
      },
    ];
  });
}

export type OpenWrtSummary = {
  version: string | null;
  uptimeSeconds: number | null;
  interfaces:
    | {
        name: string;
        device: string | null;
        up: boolean;
        rxBytes: number | null;
        txBytes: number | null;
      }[]
    | null;
  /** Wireless interfaces the router has; null when it could not say. */
  wirelessInterfaces: number | null;
  /** The reads the router refused or does not have, as `object method`. */
  notRead: string[];
  /** Null in a summary read before ports were. */
  routerPorts: RouterPorts | null;
};

const nullable = <T>(value: unknown, read: (value: unknown) => T | null): T | null => {
  if (value === null) return null;
  const parsed = read(value);
  if (parsed === null) throw new OpenWrtInvalid();
  return parsed;
};

/** The adapter's own output, checked again where it is displayed. */
export function parseSummary(value: unknown): OpenWrtSummary | null {
  try {
    const data = record(value);
    return {
      version: nullable(data.version, (item) => text(item, 64)),
      uptimeSeconds: nullable(data.uptimeSeconds, natural),
      interfaces:
        data.interfaces === null
          ? null
          : list(data.interfaces, MAX_INTERFACES).map((item) => {
              const entry = record(item);
              const name = text(entry.name, 32);
              if (!name || typeof entry.up !== 'boolean') throw new OpenWrtInvalid();
              return {
                name,
                up: entry.up,
                device: nullable(entry.device, deviceName),
                rxBytes: nullable(entry.rxBytes, natural),
                txBytes: nullable(entry.txBytes, natural),
              };
            }),
      wirelessInterfaces: nullable(data.wirelessInterfaces, natural),
      notRead: list(data.notRead, 8).map((item) => {
        const name = text(item, 64);
        if (!name) throw new OpenWrtInvalid();
        return name;
      }),
      routerPorts:
        data.routerPorts === undefined ? null : nullable(data.routerPorts, parseRouterPorts),
    };
  } catch {
    return null;
  }
}
