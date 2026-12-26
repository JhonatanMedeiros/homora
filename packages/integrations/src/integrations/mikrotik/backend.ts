import { hasControlChars, parseHttpUrl } from '@homora/utils';
import type { IntegrationAdapter, IntegrationTransport, InputErrorFactory } from '../../backend.js';
import type { NetworkCountersReading } from '../../network-counters.js';
import type {
  NetworkClientsReading,
  NetworkReadFailure,
  NetworkReadingGap,
} from '../../network-clients.js';
import {
  MAX_CLIENTS,
  MikroTikInvalid,
  parseInterfaceCounters,
  parseInterfaceSummary,
  parseLeases,
  parseResource,
  parseStations,
  type MikroTikLease,
  type MikroTikSummary,
} from './contracts.js';
import { mikroTikDefinition } from './definition.js';

export type MikroTikConfig = { url: string; username: string; secret: string };

export type MikroTikErrorKind =
  | 'auth'
  | 'refused'
  | 'certificate'
  | 'timeout'
  | 'oversized'
  | 'unsupported'
  | 'unavailable';

/** Which certificate check failed. Both are `networkFailure: 'certificate'`. */
export type MikroTikCertificate = 'unknown-ca' | 'name-mismatch';

/** Fixed messages only: the router's text and transport errors never reach them. */
const MESSAGES: Record<MikroTikErrorKind, string> = {
  auth: 'MikroTik rejected the login.',
  refused: 'MikroTik refused the read. The group needs the read, api and rest-api policies.',
  certificate:
    'The MikroTik certificate could not be verified. Attach its CA to the connection and use a name listed in the certificate.',
  timeout: 'MikroTik did not answer in time.',
  oversized: 'The MikroTik answer was larger than Homora accepts.',
  unsupported: 'This RouterOS router has neither the wifi nor the wireless registration table.',
  unavailable: 'Could not query MikroTik.',
};

const UNKNOWN_CA = new Set([
  'UNABLE_TO_GET_ISSUER_CERT_LOCALLY',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'SELF_SIGNED_CERT_IN_CHAIN',
  'DEPTH_ZERO_SELF_SIGNED_CERT',
  'UNABLE_TO_GET_ISSUER_CERT',
]);

export class MikroTikError extends Error {
  readonly kind: MikroTikErrorKind;
  readonly certificate?: MikroTikCertificate;
  constructor(kind: MikroTikErrorKind, certificate?: MikroTikCertificate) {
    super(MESSAGES[kind]);
    this.name = 'MikroTikError';
    this.kind = kind;
    this.certificate = certificate;
  }
  /**
   * What the host records. A timeout and an oversized body are both unavailable, and `kind` still
   * tells them apart.
   */
  get networkFailure(): NetworkReadFailure {
    if (this.kind === 'timeout' || this.kind === 'oversized') return 'unavailable';
    return this.kind;
  }
}

/** Maps a thrown transport error to a fixed error; only the code and the host's words are read. */
function transportError(error: unknown): MikroTikError {
  if (error instanceof MikroTikError) return error;
  const code = (error as { code?: unknown } | null)?.code;
  if (code === 'ERR_TLS_CERT_ALTNAME_INVALID')
    return new MikroTikError('certificate', 'name-mismatch');
  if (typeof code === 'string' && UNKNOWN_CA.has(code))
    return new MikroTikError('certificate', 'unknown-ca');
  const message = error instanceof Error ? error.message : '';
  if (message === 'Timeout exceeded.' || message === 'DNS resolution timed out.')
    return new MikroTikError('timeout');
  if (message === 'Response exceeded limit.') return new MikroTikError('oversized');
  return new MikroTikError('unavailable');
}

function httpError(status: number): MikroTikError {
  if (status === 401) return new MikroTikError('auth');
  if (status === 500) return new MikroTikError('refused');
  return new MikroTikError('unavailable');
}

const USERNAME = /^[\u0021-\u007E]{1,64}$/;
const MAX_BODY = 2_000_000;

const RESOURCE = 'system/resource';
const INTERFACES = 'interface';
const WIFI = 'interface/wifi/registration-table';
const WIRELESS = 'interface/wireless/registration-table';
const LEASES = 'ip/dhcp-server/lease';

const SUMMARY_RESOURCE = ['version', 'uptime'] as const;
const SUMMARY_INTERFACE = ['name', 'type', 'running', 'disabled', 'rx-byte', 'tx-byte'] as const;
const COUNTER_RESOURCE = ['uptime'] as const;
const COUNTER_INTERFACE = ['.id', 'name', 'type', 'rx-byte', 'tx-byte'] as const;
const WIFI_FIELDS = [
  'interface',
  'mac-address',
  'uptime',
  'last-activity',
  'signal',
  'band',
  'bytes',
  'authorized',
] as const;
const WIRELESS_FIELDS = [
  'interface',
  'mac-address',
  'ap',
  'uptime',
  'signal-strength',
  'bytes',
] as const;
const LEASE_FIELDS = [
  'mac-address',
  'active-mac-address',
  'address',
  'active-address',
  'status',
  'host-name',
] as const;

const GAPS = [
  'truncated',
  'unreadable-items',
  'presence-unknown',
  'leases-unavailable',
] as const satisfies readonly NetworkReadingGap[];

type Reply = { status: number; body: unknown };
type Section<T> = { value: T } | { failed: 'menu' | 'bad' };
type StationList = ReturnType<typeof parseStations>;

/** Wifi rows win on a shared MAC. A later wireless row past the cap is a gap, not a second client. */
function mergeStations(wifi: StationList, wireless: StationList): StationList {
  const byMac = new Map(wifi.stations.map((station) => [station.mac, station]));
  let truncated = wifi.truncated || wireless.truncated;
  for (const station of wireless.stations) {
    if (byMac.has(station.mac)) continue;
    if (byMac.size >= MAX_CLIENTS) {
      truncated = true;
      continue;
    }
    byMac.set(station.mac, station);
  }
  return {
    stations: [...byMac.values()],
    unreadable: wifi.unreadable + wireless.unreadable,
    truncated,
  };
}

export function createMikroTikAdapter(
  transport: IntegrationTransport,
  inputError: InputErrorFactory,
): IntegrationAdapter<MikroTikConfig, MikroTikSummary> & {
  collectClients(config: MikroTikConfig): Promise<NetworkClientsReading>;
  collectCounters(config: MikroTikConfig): Promise<NetworkCountersReading>;
} {
  function validate(config: MikroTikConfig): MikroTikConfig {
    if (!config || typeof config !== 'object') throw inputError('invalid-data');
    const url = parseHttpUrl(config.url, {
      httpsOnly: true,
      allowPath: false,
      allowQuery: false,
      allowHash: false,
      maxLength: 2048,
    });
    if (!url) throw inputError('https-url-required');
    if (
      typeof config.username !== 'string' ||
      !USERNAME.test(config.username) ||
      config.username.includes(':')
    )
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

  function authorization(config: MikroTikConfig) {
    return `Basic ${Buffer.from(`${config.username}:${config.secret}`, 'utf8').toString('base64')}`;
  }

  /** One GET. Login, TLS, refusal, timeout and size failures end the whole observation. */
  async function request(
    config: MikroTikConfig,
    menu: string,
    fields: readonly string[],
  ): Promise<Reply> {
    let response: Reply;
    try {
      response = await transport({
        origin: config.url,
        path: `/rest/${menu}?${new URLSearchParams({ '.proplist': fields.join(',') }).toString()}`,
        authorization: authorization(config),
        accept: 'application/json',
        maxBodyBytes: MAX_BODY,
      });
    } catch (error) {
      throw transportError(error);
    }
    if (response.status === 401 || response.status === 500 || response.status === 403)
      throw httpError(response.status);
    return response;
  }

  async function section<T>(
    config: MikroTikConfig,
    menu: string,
    fields: readonly string[],
    parse: (body: unknown) => T,
  ): Promise<Section<T>> {
    const response = await request(config, menu, fields);
    if (response.status === 400 || response.status === 404) return { failed: 'menu' };
    if (response.status !== 200) throw new MikroTikError('unavailable');
    try {
      return { value: parse(response.body) };
    } catch (error) {
      if (error instanceof MikroTikInvalid) return { failed: 'bad' };
      throw error;
    }
  }

  async function collect(input: MikroTikConfig): Promise<MikroTikSummary> {
    const config = validate(input);
    const resource = await section(config, RESOURCE, SUMMARY_RESOURCE, parseResource);
    const interfaces = await section(config, INTERFACES, SUMMARY_INTERFACE, parseInterfaceSummary);
    if ('failed' in resource && 'failed' in interfaces)
      throw new MikroTikError(
        resource.failed === 'menu' && interfaces.failed === 'menu' ? 'unsupported' : 'unavailable',
      );
    return {
      version: 'value' in resource ? resource.value.version : null,
      uptimeSeconds: 'value' in resource ? resource.value.uptimeSeconds : null,
      interfaces: 'value' in interfaces ? interfaces.value : null,
      notRead: [
        ...('failed' in resource ? ['system resource' as const] : []),
        ...('failed' in interfaces ? ['interface' as const] : []),
      ],
    };
  }

  async function collectCounters(input: MikroTikConfig): Promise<NetworkCountersReading> {
    const config = validate(input);
    const resource = await section(config, RESOURCE, COUNTER_RESOURCE, parseResource);
    const interfaces = await section(config, INTERFACES, COUNTER_INTERFACE, parseInterfaceCounters);
    // A partial interface list must not become a traffic sample.
    if ('failed' in interfaces) throw new MikroTikError('unavailable');
    return {
      uptimeSeconds: 'value' in resource ? resource.value.uptimeSeconds : null,
      interfaces: interfaces.value,
    };
  }

  /**
   * One registration menu. Null means it is absent (HTTP 400 or 404). The host drops the error
   * body, so a 400 cannot be told apart from a closed session. Anything else that is not a list
   * fails the observation: it must not look like a complete zero.
   */
  async function registrationTable(
    config: MikroTikConfig,
    menu: string,
    fields: readonly string[],
  ): Promise<unknown[] | null> {
    const response = await request(config, menu, fields);
    if (response.status === 400 || response.status === 404) return null;
    if (response.status !== 200 || !Array.isArray(response.body))
      throw new MikroTikError('unavailable');
    return response.body;
  }

  /**
   * Wifi, then wireless. The routeros package still answers the wifi table with an empty list, so
   * an empty 200 is not "no wireless clients". Both tables can list clients at once when the new
   * and the old CAPsMAN run together (RouterOS 7.26, Wireless): the same MAC is kept once, and the
   * wifi row wins. A missing menu is not zero clients.
   */
  async function stations(config: MikroTikConfig) {
    const wifi = await registrationTable(config, WIFI, WIFI_FIELDS);
    if (wifi === null) {
      const wireless = await registrationTable(config, WIRELESS, WIRELESS_FIELDS);
      if (wireless === null) throw new MikroTikError('unsupported');
      return parseStations(wireless, 'wireless');
    }
    const parsed = parseStations(wifi, 'wifi');
    const wireless = await registrationTable(config, WIRELESS, WIRELESS_FIELDS);
    if (wireless === null) return parsed;
    return mergeStations(parsed, parseStations(wireless, 'wireless'));
  }

  async function leases(config: MikroTikConfig): Promise<Map<string, MikroTikLease> | null> {
    const response = await request(config, LEASES, LEASE_FIELDS);
    if (response.status === 400 || response.status === 404) return null;
    if (response.status !== 200) throw new MikroTikError('unavailable');
    try {
      return parseLeases(response.body);
    } catch (error) {
      if (error instanceof MikroTikInvalid) return null;
      throw error;
    }
  }

  async function collectClients(input: MikroTikConfig): Promise<NetworkClientsReading> {
    const config = validate(input);
    const parsed = await stations(config);
    const named = await leases(config);
    const gaps = new Set<NetworkReadingGap>();
    if (parsed.unreadable > 0) gaps.add('unreadable-items');
    if (parsed.truncated) gaps.add('truncated');
    if (named === null) gaps.add('leases-unavailable');
    const points = new Map<string, NonNullable<NetworkClientsReading['accessPoints']>[number]>();
    const clients = parsed.stations.map((station) => {
      if (station.presenceUnknown) gaps.add('presence-unknown');
      const lease = named?.get(station.mac);
      const accessPoint = station.interfaceName
        ? { id: station.interfaceName, name: station.interfaceName }
        : null;
      if (accessPoint && !points.has(accessPoint.id))
        points.set(accessPoint.id, {
          id: accessPoint.id,
          name: accessPoint.name,
          status: 'unknown',
        });
      // The wifi manual: tx is transmitted to the client, rx is received from the client.
      const client: NetworkClientsReading['clients'][number] = {
        id: station.mac,
        mac: station.mac,
        hostname: lease?.hostname ?? null,
        address: lease?.address ?? null,
        linkType: 'wifi',
        online: station.online,
        accessPoint,
        band: station.band,
        signalDbm: station.signalDbm,
        signalPercent: null,
      };
      if (station.downloadBytes !== null && station.uploadBytes !== null)
        client.traffic = {
          downloadBytes: station.downloadBytes,
          uploadBytes: station.uploadBytes,
          connectedSeconds: station.connectedSeconds,
        };
      return client;
    });
    return {
      clients,
      accessPoints: [...points.values()],
      gaps: GAPS.filter((gap) => gaps.has(gap)),
      notObserved: ['wired'],
    };
  }

  return {
    type: mikroTikDefinition.type,
    label: mikroTikDefinition.label,
    capabilities: mikroTikDefinition.capabilities,
    validate,
    collect,
    collectClients,
    collectCounters,
  };
}
