import { hasControlChars, parseHttpUrl } from '@homora/utils';
import type { IntegrationAdapter, IntegrationTransport, InputErrorFactory } from '../../backend.js';
import type { NetworkCountersReading } from '../../network-counters.js';
import type {
  NetworkClientReading,
  NetworkClientsReading,
  NetworkReadFailure,
  NetworkReadingGap,
} from '../../network-clients.js';
import {
  MAX_CLIENTS,
  OpnSenseInvalid,
  parseArp,
  parseLeases,
  parseNdp,
  parseOwnMacs,
  parseProductVersion,
  parseStates,
  parseStatistics,
  parseStatisticsReading,
  parseUptime,
  preferAddress,
  type OpnSenseInterface,
  type OpnSenseSummary,
} from './contracts.js';
import { opnsenseDefinition } from './definition.js';

export type OpnSenseConfig = { url: string; tokenId: string; secret: string };

/** Snake-case paths from OPNsense 26.7.11. None of them carry a query. */
export const OPNSENSE_PATHS = {
  information: '/api/diagnostics/system/system_information',
  time: '/api/diagnostics/system/system_time',
  states: '/api/diagnostics/firewall/pf_states',
  statistics: '/api/diagnostics/interface/get_interface_statistics',
  arp: '/api/diagnostics/interface/get_arp',
  ndp: '/api/diagnostics/interface/get_ndp',
  leases4: '/api/kea/leases4/search',
  leases6: '/api/kea/leases6/search',
} as const;

const SMALL = 65_536;
const LARGE = 1_048_576;
const CREDENTIAL = /^[A-Za-z0-9+/]{16,128}={0,2}$/;
const credential = (value: unknown) =>
  typeof value === 'string' && CREDENTIAL.test(value) && !hasControlChars(value);

export type OpnSenseErrorKind =
  | 'auth'
  | 'certificate'
  | 'rate-limited'
  | 'refused'
  | 'unsupported'
  | 'unavailable';

const MESSAGES: Record<OpnSenseErrorKind, string> = {
  auth: 'OPNsense rejected the API key.',
  certificate:
    'The OPNsense certificate could not be verified. Attach it or its CA to the connection and use a name listed in it.',
  'rate-limited': 'OPNsense is limiting requests; try again later.',
  refused: 'OPNsense refused the read. Check the user and its privileges.',
  unsupported: 'The OPNsense firewall does not have these reads.',
  unavailable: 'Could not query OPNsense.',
};

export class OpnSenseError extends Error {
  readonly kind: OpnSenseErrorKind;
  constructor(kind: OpnSenseErrorKind) {
    super(MESSAGES[kind]);
    this.kind = kind;
    this.name = 'OpnSenseError';
  }
  /** The reason an individual collection reports to the host. */
  get networkFailure(): NetworkReadFailure {
    return this.kind;
  }
}

const CERTIFICATE_CODES =
  /^(?:ERR_TLS_CERT_ALTNAME_INVALID|CERT_[A-Z_]+|DEPTH_ZERO_SELF_SIGNED_CERT|SELF_SIGNED_CERT_IN_CHAIN|UNABLE_TO_(?:VERIFY_LEAF_SIGNATURE|GET_ISSUER_CERT(?:_LOCALLY)?)|ERR_SSL_[A-Z_]+)$/;

function transportError(error: unknown): OpnSenseError {
  if (error instanceof OpnSenseError) return error;
  const code = (error as { code?: unknown } | null)?.code;
  if (typeof code === 'string' && CERTIFICATE_CODES.test(code))
    return new OpnSenseError('certificate');
  const message = error instanceof Error ? error.message : '';
  if (message.startsWith('Integration authentication') || /^HTTP response 40[13]\./.test(message))
    return new OpnSenseError('auth');
  if (message === 'HTTP response 429.') return new OpnSenseError('rate-limited');
  return new OpnSenseError('unavailable');
}

type Read<T> =
  | { ok: true; value: T }
  | { ok: false; reason: 'auth' | 'denied' | 'absent' | 'failed' };

function nothing(reads: Read<unknown>[]): OpnSenseError {
  const reasons = new Set(reads.flatMap((item) => (item.ok ? [] : [item.reason])));
  if (reasons.has('failed')) return new OpnSenseError('unavailable');
  if (reasons.has('auth')) return new OpnSenseError('auth');
  return new OpnSenseError(reasons.has('denied') ? 'refused' : 'unsupported');
}

type Draft = { id: string; mac: string | null; hostname: string | null; address: string | null };

function remember(
  clients: Map<string, Draft>,
  id: string,
  next: Draft,
  truncated: { on: boolean },
) {
  const held = clients.get(id);
  if (!held && clients.size >= MAX_CLIENTS) {
    truncated.on = true;
    return;
  }
  clients.set(id, {
    id,
    mac: held?.mac ?? next.mac,
    hostname: held?.hostname ?? next.hostname,
    address: preferAddress(held?.address ?? null, next.address),
  });
}

export function createOpnSenseAdapter(
  transport: IntegrationTransport,
  inputError: InputErrorFactory,
): IntegrationAdapter<OpnSenseConfig, OpnSenseSummary> & {
  collectClients(
    config: OpnSenseConfig,
    options: { leases: boolean },
  ): Promise<NetworkClientsReading>;
  collectCounters(config: OpnSenseConfig): Promise<NetworkCountersReading>;
} {
  function validate(config: OpnSenseConfig): OpnSenseConfig {
    if (!config || typeof config !== 'object') throw inputError('invalid-data');
    const url = parseHttpUrl(config.url, {
      httpsOnly: true,
      allowPath: false,
      allowQuery: false,
      allowHash: false,
      maxLength: 2048,
    });
    if (!url) throw inputError('https-url-required');
    if (!credential(config.tokenId) || !credential(config.secret))
      throw inputError('invalid-token');
    return { url: url.origin, tokenId: config.tokenId, secret: config.secret };
  }

  function authorization(config: OpnSenseConfig) {
    return `Basic ${Buffer.from(`${config.tokenId}:${config.secret}`, 'utf8').toString('base64')}`;
  }

  async function read<T>(
    config: OpnSenseConfig,
    path: string,
    parse: (data: unknown) => T,
    maxBodyBytes: number,
    optional: boolean,
  ): Promise<Read<T>> {
    let response;
    try {
      response = await transport({
        origin: config.url,
        path,
        authorization: authorization(config),
        maxBodyBytes,
      });
    } catch (error) {
      throw transportError(error);
    }
    if (response.status === 401) {
      if (optional) return { ok: false, reason: 'auth' };
      throw new OpnSenseError('auth');
    }
    if (response.status === 429) throw new OpnSenseError('rate-limited');
    if (response.status === 403) return { ok: false, reason: 'denied' };
    if (response.status === 404) return { ok: false, reason: 'absent' };
    if (response.status !== 200) return { ok: false, reason: 'failed' };
    try {
      return { ok: true, value: parse(response.body) };
    } catch (error) {
      if (!(error instanceof OpnSenseInvalid)) throw error;
      return { ok: false, reason: 'failed' };
    }
  }

  async function collect(input: OpnSenseConfig): Promise<OpnSenseSummary> {
    const config = validate(input);
    const version = await read(
      config,
      OPNSENSE_PATHS.information,
      parseProductVersion,
      SMALL,
      false,
    );
    const uptime = await read(config, OPNSENSE_PATHS.time, parseUptime, SMALL, false);
    const states = await read(config, OPNSENSE_PATHS.states, parseStates, SMALL, false);
    const interfaces = await read(
      config,
      OPNSENSE_PATHS.statistics,
      parseStatisticsReading,
      LARGE,
      false,
    );
    const useful =
      (version.ok && version.value !== null) ||
      (states.ok && states.value !== null) ||
      interfaces.ok;
    if (!useful) throw nothing([version, uptime, states, interfaces]);
    const notRead = [
      version.ok ? null : 'version',
      uptime.ok ? null : 'uptime',
      states.ok ? null : 'states',
      interfaces.ok ? null : 'interfaces',
    ].filter((item) => item !== null);
    return {
      version: version.ok ? version.value : null,
      uptimeSeconds: uptime.ok ? uptime.value : null,
      states: states.ok ? states.value : null,
      interfaces: interfaces.ok ? interfaces.value.interfaces : null,
      interfacesTruncated: interfaces.ok ? interfaces.value.truncated : false,
      notRead,
    };
  }

  async function collectCounters(input: OpnSenseConfig): Promise<NetworkCountersReading> {
    const config = validate(input);
    const uptime = await read(config, OPNSENSE_PATHS.time, parseUptime, SMALL, false);
    const interfaces = await read(config, OPNSENSE_PATHS.statistics, parseStatistics, LARGE, false);
    if (!interfaces.ok) throw nothing([interfaces]);
    return {
      uptimeSeconds: uptime.ok ? uptime.value : null,
      interfaces: interfaces.value.map((item: OpnSenseInterface) => ({
        name: item.name,
        device: item.device,
        upSeconds: null,
        rxBytes: item.rxBytes,
        txBytes: item.txBytes,
      })),
    };
  }

  async function collectClients(
    input: OpnSenseConfig,
    options: { leases: boolean },
  ): Promise<NetworkClientsReading> {
    const config = validate(input);
    const leases = options.leases === true;
    const gaps = new Set<NetworkReadingGap>(['presence-unknown']);
    const arp = await read(config, OPNSENSE_PATHS.arp, parseArp, LARGE, true);
    const ndp = await read(config, OPNSENSE_PATHS.ndp, parseNdp, LARGE, true);
    // A transient error on either neighbor table fails the whole minute so sightings are not split.
    if ((!arp.ok && arp.reason === 'failed') || (!ndp.ok && ndp.reason === 'failed'))
      throw new OpnSenseError('unavailable');
    const v4 = leases ? await read(config, OPNSENSE_PATHS.leases4, parseLeases, LARGE, true) : null;
    const v6 = leases ? await read(config, OPNSENSE_PATHS.leases6, parseLeases, LARGE, true) : null;
    const leaseOk = (v4?.ok ?? false) || (v6?.ok ?? false);
    if (!arp.ok && !ndp.ok && !leaseOk)
      throw nothing([arp, ndp, ...(v4 ? [v4] : []), ...(v6 ? [v6] : [])]);
    if (!arp.ok || !ndp.ok) gaps.add('unreadable-items');
    if (leases && (!v4?.ok || !v6?.ok)) gaps.add('leases-unavailable');
    let ownMacs = new Set<string>();
    try {
      const stats = await read(config, OPNSENSE_PATHS.statistics, parseOwnMacs, LARGE, true);
      if (stats.ok) ownMacs = stats.value;
    } catch {
      // Keep every neighbor when interface statistics cannot be read.
    }
    const truncated = { on: false };
    const clients = new Map<string, Draft>();
    for (const neighbor of [...(arp.ok ? arp.value : []), ...(ndp.ok ? ndp.value : [])]) {
      if (ownMacs.has(neighbor.mac)) continue;
      remember(clients, neighbor.mac, { id: neighbor.mac, ...neighbor }, truncated);
    }
    for (const lease of [...(v4?.ok ? v4.value : []), ...(v6?.ok ? v6.value : [])]) {
      const id = lease.mac ?? (lease.duid ? `duid:${lease.duid}` : null);
      if (id) remember(clients, id, { ...lease, id }, truncated);
    }
    if (truncated.on) gaps.add('truncated');
    return {
      clients: [...clients.values()].map((client) => clientOf(client)),
      accessPoints: null,
      gaps: [...gaps],
      notObserved: ['wired', 'wireless'],
    };
  }

  return {
    type: opnsenseDefinition.type,
    label: opnsenseDefinition.label,
    capabilities: opnsenseDefinition.capabilities,
    validate,
    collect,
    collectClients,
    collectCounters,
  };
}

function clientOf(draft: Draft): NetworkClientReading {
  return {
    id: draft.id,
    mac: draft.mac,
    hostname: draft.hostname,
    address: draft.address,
    linkType: 'unknown',
    online: false,
    accessPoint: null,
    band: null,
    signalDbm: null,
    signalPercent: null,
  };
}
