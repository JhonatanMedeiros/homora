import { hasControlChars, parseHttpUrl } from '@homora/utils';
import type { IntegrationAdapter, InputErrorFactory } from '../../backend.js';
import type { NetworkCountersReading } from '../../network-counters.js';
import type {
  NetworkClientReading,
  NetworkClientsReading,
  NetworkReadFailure,
  NetworkReadingGap,
} from '../../network-clients.js';
import type { UbusReadCall, UbusTransport } from '../../ubus.js';
import {
  MAX_STATIONS,
  MAX_WIRELESS,
  OpenWrtInvalid,
  parseCounters,
  parseDevices,
  parseInterfaces,
  parseLeases,
  parseStations,
  parseUptime,
  parseVersion,
  parseWireless,
  parseWirelessDevices,
  type OpenWrtLease,
  type OpenWrtStation,
  type OpenWrtSummary,
  type OpenWrtWireless,
} from './contracts.js';
import { parseBoard, routerPorts } from './ports.js';
import { openWrtDefinition } from './definition.js';

export type OpenWrtConfig = { url: string; username: string; secret: string };

export type OpenWrtErrorKind =
  | 'auth'
  | 'certificate'
  | 'rate-limited'
  | 'refused'
  | 'unsupported'
  | 'unavailable';
/** Fixed messages only: the router's text and transport errors never reach them. */
const MESSAGES: Record<OpenWrtErrorKind, string> = {
  auth: 'OpenWrt rejected the login.',
  certificate:
    'The OpenWrt certificate could not be verified. Attach it or its CA to the connection and use a name listed in it.',
  'rate-limited': 'OpenWrt is limiting requests; try again later.',
  refused: 'The OpenWrt access list refused every read. Check the login and its ACL file.',
  unsupported:
    'The OpenWrt router does not have these reads. Check that rpcd-mod-iwinfo and rpcd-mod-luci are installed.',
  unavailable: 'Could not query OpenWrt.',
};
export class OpenWrtError extends Error {
  readonly kind: OpenWrtErrorKind;
  constructor(kind: OpenWrtErrorKind) {
    super(MESSAGES[kind]);
    this.kind = kind;
    this.name = 'OpenWrtError';
  }
  /** The reason an individual collection reports to the host. */
  get networkFailure(): NetworkReadFailure {
    return this.kind;
  }
}

const CERTIFICATE_CODES =
  /^(?:ERR_TLS_CERT_ALTNAME_INVALID|CERT_[A-Z_]+|DEPTH_ZERO_SELF_SIGNED_CERT|SELF_SIGNED_CERT_IN_CHAIN|UNABLE_TO_(?:VERIFY_LEAF_SIGNATURE|GET_ISSUER_CERT(?:_LOCALLY)?)|ERR_SSL_[A-Z_]+)$/;

/** Maps a thrown transport error to a fixed error; only the code and the host's words are read. */
function transportError(error: unknown): OpenWrtError {
  if (error instanceof OpenWrtError) return error;
  const code = (error as { code?: unknown } | null)?.code;
  if (typeof code === 'string' && CERTIFICATE_CODES.test(code))
    return new OpenWrtError('certificate');
  const message = error instanceof Error ? error.message : '';
  if (message.startsWith('Integration authentication') || /^HTTP response 40[13]\./.test(message))
    return new OpenWrtError('auth');
  if (message === 'HTTP response 429.') return new OpenWrtError('rate-limited');
  return new OpenWrtError('unavailable');
}

const nameOf = (call: UbusReadCall) => `${call.object} ${call.method}`;

/** A read that gave nothing usable, with why, without failing the reads around it. */
type Read<T> = { value: T } | { value: null; reason: 'denied' | 'absent' | 'failed' };

/** Nothing usable: nonsense first, then a refusal; only then is it what the router lacks. */
function nothing(reads: Read<unknown>[]): OpenWrtError {
  const reasons = new Set(reads.map((item) => ('reason' in item ? item.reason : null)));
  if (reasons.has('failed')) return new OpenWrtError('unavailable');
  return new OpenWrtError(reasons.has('denied') ? 'refused' : 'unsupported');
}

function leasesByMac(leases: readonly OpenWrtLease[]) {
  const byMac = new Map<string, OpenWrtLease>();
  for (const lease of leases) {
    const held = byMac.get(lease.mac);
    byMac.set(lease.mac, {
      mac: lease.mac,
      hostname: held?.hostname ?? lease.hostname,
      address: held?.address ?? lease.address,
    });
  }
  return byMac;
}

export function createOpenWrtAdapter(
  ubus: UbusTransport,
  inputError: InputErrorFactory,
): IntegrationAdapter<OpenWrtConfig, OpenWrtSummary> & {
  collectClients(config: OpenWrtConfig): Promise<NetworkClientsReading>;
  collectCounters(config: OpenWrtConfig): Promise<NetworkCountersReading>;
} {
  function validate(config: OpenWrtConfig): OpenWrtConfig {
    if (!config || typeof config !== 'object') throw inputError('invalid-data');
    const url = parseHttpUrl(config.url, {
      httpsOnly: true,
      allowPath: false,
      allowQuery: false,
      allowHash: false,
      maxLength: 2048,
    });
    if (!url) throw inputError('https-url-required');
    if (typeof config.username !== 'string' || !/^[A-Za-z0-9_.-]{1,64}$/.test(config.username))
      throw inputError('invalid-config');
    if (
      typeof config.secret !== 'string' ||
      config.secret.length === 0 ||
      config.secret.length > 256 ||
      hasControlChars(config.secret)
    )
      throw inputError('invalid-token');
    return { url: url.origin, username: config.username, secret: config.secret };
  }

  /**
   * One read. Login, TLS and connection failures end the whole observation; a refusal, a missing
   * object or an answer that does not parse end only this read.
   */
  async function read<T>(call: UbusReadCall, parse: (data: unknown) => T): Promise<Read<T>> {
    let result;
    try {
      result = await ubus(call);
    } catch (error) {
      throw transportError(error);
    }
    if (result.status !== 'ok') return { value: null, reason: result.status };
    try {
      return { value: parse(result.data) };
    } catch (error) {
      if (!(error instanceof OpenWrtInvalid)) throw error;
      return { value: null, reason: 'failed' };
    }
  }

  async function network() {
    const interfaces = await read({ object: 'network.interface', method: 'dump' }, parseInterfaces);
    const counters = await read({ object: 'network.device', method: 'status' }, parseCounters);
    return { interfaces, counters };
  }

  async function collect(input: OpenWrtConfig): Promise<OpenWrtSummary> {
    validate(input);
    const notRead: string[] = [];
    const noted = async <T>(call: UbusReadCall, parse: (data: unknown) => T) => {
      const result = await read(call, parse);
      if ('reason' in result) notRead.push(nameOf(call));
      return result;
    };
    // One at a time: a router is small, and a refused call makes the host sign in again.
    const version = await noted({ object: 'system', method: 'board' }, parseVersion);
    const uptime = await noted({ object: 'system', method: 'info' }, parseUptime);
    const interfaces = await noted(
      { object: 'network.interface', method: 'dump' },
      parseInterfaces,
    );
    const status = await noted({ object: 'network.device', method: 'status' }, (data) => ({
      counters: parseCounters(data),
      devices: parseDevices(data),
    }));
    const wireless = await noted({ object: 'iwinfo', method: 'devices' }, parseWirelessDevices);
    if (interfaces.value === null && wireless.value === null && uptime.value === null)
      throw nothing([interfaces, wireless, uptime]);
    // Optional: an access list written before it existed refuses it, which the ports card says,
    // and the summary is not incomplete for that.
    const board = await read({ object: 'luci-rpc', method: 'getBoardJSON' }, parseBoard);
    return {
      version: version.value,
      uptimeSeconds: uptime.value,
      interfaces:
        interfaces.value?.map(({ name, device, up }) => {
          const held = device ? status.value?.counters.get(device) : undefined;
          return {
            name,
            device,
            up,
            rxBytes: held?.rxBytes ?? null,
            txBytes: held?.txBytes ?? null,
          };
        }) ?? null,
      wirelessInterfaces: wireless.value?.names.length ?? null,
      notRead,
      routerPorts:
        'reason' in board
          ? { status: board.reason }
          : routerPorts({
              board: board.value,
              devices: status.value?.devices ?? null,
              interfaces: interfaces.value,
              wireless: wireless.value?.names ?? [],
            }),
    };
  }

  async function collectCounters(input: OpenWrtConfig): Promise<NetworkCountersReading> {
    validate(input);
    const uptime = await read({ object: 'system', method: 'info' }, parseUptime);
    const { interfaces, counters } = await network();
    if (interfaces.value === null || counters.value === null) throw nothing([interfaces, counters]);
    return {
      uptimeSeconds: uptime.value,
      interfaces: interfaces.value.flatMap(({ name, device, upSeconds }) => {
        const held = device ? counters.value.get(device) : undefined;
        return device && held ? [{ name, device, upSeconds, ...held }] : [];
      }),
    };
  }

  type Heard = OpenWrtStation & {
    accessPoint: { id: string; name: string };
    band: OpenWrtWireless['band'];
  };

  /**
   * The stations of every access point interface. Null when nothing about Wi-Fi could be read, so
   * that it is never mistaken for nobody connected.
   */
  async function wifi(gaps: Set<NetworkReadingGap>) {
    const devices = await read({ object: 'iwinfo', method: 'devices' }, parseWirelessDevices);
    if (devices.value === null) return { observed: null, reads: [devices] };
    const { names, unreadable } = devices.value;
    /** Why radios gave nothing, for when none of them gave anything. */
    const reads: Read<unknown>[] = unreadable > 0 ? [{ value: null, reason: 'failed' }] : [];
    if (unreadable > 0) gaps.add('unreadable-items');
    if (names.length > MAX_WIRELESS) gaps.add('truncated');
    const points: NonNullable<NetworkClientsReading['accessPoints']> = [];
    const stations = new Map<string, Heard>();
    let readable = 0;
    let failed = 0;
    for (const device of names.slice(0, MAX_WIRELESS)) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- one request at a time on a small router
      const info = await read({ object: 'iwinfo', method: 'info', device }, parseWireless);
      if (info.value === null) {
        // Nor were its stations read, so what is counted elsewhere is only part of them.
        gaps.add('access-points-unavailable');
        gaps.add('page-failed');
        failed += 1;
        reads.push(info);
        continue;
      }
      if (!info.value.accessPoint) continue;
      const { ssid, band } = info.value;
      const accessPoint = { id: device, name: ssid ? `${ssid} (${device})` : device };
      points.push({ ...accessPoint, status: 'unknown' });
      // oxlint-disable-next-line eslint/no-await-in-loop -- one request at a time on a small router
      const list = await read({ object: 'iwinfo', method: 'assoclist', device }, parseStations);
      if (list.value === null) {
        gaps.add('page-failed');
        failed += 1;
        reads.push(list);
        continue;
      }
      readable += 1;
      if (list.value.unreadable > 0) gaps.add('unreadable-items');
      for (const station of list.value.stations) {
        const held = stations.get(station.mac);
        // Heard on two interfaces: the one it spoke on last is where it is.
        if (held && held.inactiveMs <= station.inactiveMs) continue;
        if (!held && stations.size >= MAX_STATIONS) {
          gaps.add('truncated');
          continue;
        }
        stations.set(station.mac, { ...station, accessPoint, band });
      }
    }
    return {
      observed: (failed > 0 || unreadable > 0) && readable === 0 ? null : { points, stations },
      reads,
    };
  }

  /** One lease per hardware address, preferring what carries a name and an IPv4 address. */
  async function collectClients(input: OpenWrtConfig): Promise<NetworkClientsReading> {
    validate(input);
    const gaps = new Set<NetworkReadingGap>();
    const radio = await wifi(gaps);
    const leases = await read({ object: 'luci-rpc', method: 'getDHCPLeases' }, parseLeases);
    if (radio.observed === null && leases.value === null) throw nothing([...radio.reads, leases]);
    if (radio.observed === null) gaps.add('access-points-unavailable');
    if (leases.value === null) gaps.add('leases-unavailable');
    const named = leasesByMac(leases.value ?? []);
    const clients = new Map<string, NetworkClientReading>();
    for (const station of radio.observed?.stations.values() ?? []) {
      if (station.authorized === null) gaps.add('presence-unknown');
      const lease = named.get(station.mac);
      clients.set(station.mac, {
        id: station.mac,
        mac: station.mac,
        hostname: lease?.hostname ?? null,
        address: lease?.address ?? null,
        linkType: 'wifi',
        online: station.authorized === true,
        accessPoint: station.accessPoint,
        band: station.band,
        signalDbm: station.signalDbm,
        signalPercent: null,
        // The access point counts from its side: what it sent is what the client downloaded.
        ...(station.txBytes === null || station.rxBytes === null
          ? {}
          : {
              traffic: {
                downloadBytes: station.txBytes,
                uploadBytes: station.rxBytes,
                connectedSeconds: station.connectedSeconds,
              },
            }),
      });
    }
    // After the stations, so that a bound drops leases before connected clients.
    for (const lease of named.values()) {
      if (clients.has(lease.mac)) continue;
      clients.set(lease.mac, {
        id: lease.mac,
        mac: lease.mac,
        hostname: lease.hostname,
        address: lease.address,
        // A lease does not say how the device connects, nor that it is connected.
        linkType: 'unknown',
        online: false,
        accessPoint: null,
        band: null,
        signalDbm: null,
        signalPercent: null,
      });
    }
    return {
      clients: [...clients.values()],
      accessPoints: radio.observed?.points ?? null,
      gaps: [...gaps],
      notObserved: radio.observed === null ? ['wired', 'wireless'] : ['wired'],
    };
  }

  return {
    type: openWrtDefinition.type,
    label: openWrtDefinition.label,
    capabilities: openWrtDefinition.capabilities,
    validate,
    collect,
    collectClients,
    collectCounters,
  };
}
