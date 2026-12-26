import { hasControlChars, parseHttpUrl } from '@homora/utils';
import type { IntegrationAdapter, IntegrationTransport, InputErrorFactory } from '../../backend.js';
import type {
  NetworkClientReading,
  NetworkClientsReading,
  NetworkReadFailure,
  NetworkReadingGap,
} from '../../network-clients.js';
import type { NetworkCountersReading } from '../../network-counters.js';
import { parseClientRow } from './clients.js';
import { unifiDefinition } from './definition.js';
import {
  MAX_PAGES,
  MAX_ROWS,
  PAGE_LIMIT,
  UnifiInvalid,
  accessPointsOf,
  parseClientCount,
  parseDeviceRow,
  parseInfo,
  parsePage,
  parseSitePage,
  summarizeDevices,
  uuidOf,
  type UnifiDeviceRow,
  type UnifiSummary,
  type UnifiUnavailable,
} from './contracts.js';
import { applyStations, classicRows, deviceCounters, officialMac } from './internal.js';

export type UnifiConfig = { url: string; siteId: string; secret: string };

/** Local integration API. The cloud connector is never called. */
const BASE = '/proxy/network/integration';
const MAX_BODY = 1_000_000;
const SMALL_BODY = 65_536;
/** Printable ASCII. The official key length is not documented; 512 is Homora's cap. */
const credential = /^[\u0021-\u007E]{1,512}$/;

export type UnifiErrorKind =
  | 'auth'
  | 'rate-limited'
  | 'certificate'
  | 'site'
  | 'incomplete'
  | 'refused'
  | 'unavailable';

/** Fixed messages only: the console's text, status text and transport errors never reach them. */
const MESSAGES: Record<UnifiErrorKind, string> = {
  auth: 'UniFi rejected the API key.',
  'rate-limited': 'UniFi is limiting requests; try again later.',
  certificate:
    'The UniFi certificate could not be verified. Add the CA that signed it to the connection and use a name listed in the certificate.',
  site: 'The UniFi site was not found or is not accessible.',
  incomplete: 'The UniFi list is longer than Homora reads.',
  refused: 'UniFi refused the request.',
  unavailable: 'Could not query UniFi.',
};

export class UnifiError extends Error {
  readonly kind: UnifiErrorKind;
  readonly retryAfterSeconds?: number;
  constructor(kind: UnifiErrorKind, retryAfterSeconds?: number) {
    super(MESSAGES[kind]);
    this.kind = kind;
    this.retryAfterSeconds = retryAfterSeconds;
    this.name = 'UnifiError';
  }
  /** The reason an individual collection reports to the host. */
  get networkFailure(): NetworkReadFailure {
    return this.kind === 'incomplete' ? 'unavailable' : this.kind;
  }
}

/** The counter hook exists for every UniFi connection. Off is a status, not a failed read. */
export class UnifiCountersOff extends Error {
  readonly networkFailure = 'turned-off' as const;
  constructor() {
    super('UniFi interface counters are turned off.');
    this.name = 'UnifiCountersOff';
  }
}

const CERTIFICATE_CODES =
  /^(?:ERR_TLS_CERT_ALTNAME_INVALID|CERT_[A-Z_]+|DEPTH_ZERO_SELF_SIGNED_CERT|SELF_SIGNED_CERT_IN_CHAIN|UNABLE_TO_(?:VERIFY_LEAF_SIGNATURE|GET_ISSUER_CERT(?:_LOCALLY)?)|ERR_SSL_[A-Z_]+)$/;

function transportError(error: unknown): UnifiError {
  if (error instanceof UnifiError) return error;
  const code = (error as { code?: unknown } | null)?.code;
  if (typeof code === 'string' && CERTIFICATE_CODES.test(code))
    return new UnifiError('certificate');
  const message = error instanceof Error ? error.message : '';
  if (message === 'Integration authentication rate limited.') return new UnifiError('rate-limited');
  if (message.startsWith('Integration authentication')) return new UnifiError('auth');
  return new UnifiError('unavailable');
}

/** Credentials, TLS and rate limits fail every section. A long list fails only its own section. */
const isFatal = (error: UnifiError) =>
  error.kind === 'auth' || error.kind === 'rate-limited' || error.kind === 'certificate';

const settle = async <T>(task: () => Promise<T>): Promise<T | UnifiError> => {
  try {
    return await task();
  } catch (error) {
    return transportError(error);
  }
};

/** The site's classic name, or null when that name is not safe to put in a path. */
const verified = new WeakMap<IntegrationTransport, Map<string, string | null>>();

const pagePath = (path: string, offset: number, limit: number) =>
  `${BASE}${path}?offset=${offset}&limit=${limit}`;

function macsOf(items: readonly unknown[]): string[] | null {
  const macs: string[] = [];
  for (const item of items) {
    const mac =
      item && typeof item === 'object' && !Array.isArray(item)
        ? (item as Record<string, unknown>).mac
        : null;
    if (typeof mac !== 'string' || !mac) return null;
    macs.push(mac.toLowerCase());
  }
  return macs;
}

/** True when a classic page repeats the previous one (e.g. a console ignoring `_start`). */
function repeatsPage(previous: readonly unknown[], next: readonly unknown[]): boolean {
  if (previous.length === 0 || previous.length !== next.length) return false;
  const prevMacs = macsOf(previous);
  const nextMacs = macsOf(next);
  if (prevMacs && nextMacs) return prevMacs.every((mac, index) => mac === nextMacs[index]);
  return JSON.stringify(previous) === JSON.stringify(next);
}

export function createUnifiAdapter(
  transport: IntegrationTransport,
  inputError: InputErrorFactory,
): IntegrationAdapter<UnifiConfig, UnifiSummary> & {
  collectClients(config: UnifiConfig, internalRead?: boolean): Promise<NetworkClientsReading>;
  collectCounters(config: UnifiConfig, internalRead?: boolean): Promise<NetworkCountersReading>;
} {
  function validate(config: UnifiConfig): UnifiConfig {
    if (!config || typeof config !== 'object') throw inputError('invalid-data');
    const url = parseHttpUrl(config.url, {
      httpsOnly: true,
      allowPath: false,
      allowQuery: false,
      allowHash: false,
      maxLength: 2048,
    });
    if (!url) throw inputError('https-url-required');
    const siteId = uuidOf(config.siteId);
    if (!siteId) throw inputError('invalid-config');
    if (
      typeof config.secret !== 'string' ||
      !credential.test(config.secret) ||
      hasControlChars(config.secret)
    )
      throw inputError('invalid-token');
    return { url: url.origin, siteId, secret: config.secret };
  }

  async function get(config: UnifiConfig, path: string, maxBodyBytes: number) {
    let response;
    try {
      response = await transport({
        origin: config.url,
        path,
        apiKey: config.secret,
        maxBodyBytes,
      });
    } catch (error) {
      throw transportError(error);
    }
    if (response.status === 401) throw new UnifiError('auth');
    if (response.status === 403) throw new UnifiError('refused');
    if (response.status === 429) throw new UnifiError('rate-limited', response.retryAfterSeconds);
    if (response.status !== 200) throw new UnifiError('unavailable');
    return response.body;
  }

  async function read<T>(
    config: UnifiConfig,
    path: string,
    maxBodyBytes: number,
    parse: (body: unknown) => T,
  ): Promise<T> {
    const body = await get(config, path, maxBodyBytes);
    try {
      return parse(body);
    } catch (error) {
      if (error instanceof UnifiInvalid || error instanceof UnifiError) {
        if (error instanceof UnifiError) throw error;
        throw new UnifiError('unavailable');
      }
      throw error;
    }
  }

  /**
   * The configured site must appear in the list. The list is walked until it does, or until it
   * ends. Past the page cap the site is not reported missing: the unread part might hold it.
   * The classic site name is remembered for the optional internal read and is not returned.
   */
  async function siteReference(config: UnifiConfig): Promise<string | null> {
    const known = verified.get(transport) ?? new Map<string, string | null>();
    verified.set(transport, known);
    const key = `${config.url}/${config.siteId}`;
    if (known.has(key)) return known.get(key) ?? null;
    const seen = new Set<string>();
    for (let page = 0; page < MAX_PAGES; page++) {
      const offset = page * PAGE_LIMIT;
      // oxlint-disable-next-line eslint/no-await-in-loop -- stop at the page that has the site
      const parsed = await read(
        config,
        pagePath('/v1/sites', offset, PAGE_LIMIT),
        MAX_BODY,
        (body) => parseSitePage(body, offset, PAGE_LIMIT),
      );
      let token: string | null | undefined;
      for (const site of parsed.sites) {
        if (seen.has(site.id)) throw new UnifiError('unavailable');
        seen.add(site.id);
        if (site.id === config.siteId) token = site.token;
      }
      if (token !== undefined) {
        known.set(key, token);
        return token;
      }
      if (offset + parsed.sites.length >= parsed.totalCount) throw new UnifiError('site');
    }
    throw new UnifiError('unavailable');
  }

  const verifySite = (config: UnifiConfig) => siteReference(config).then(() => undefined);

  /**
   * One classic list. A refusal, a redirect, HTML or a different shape returns null: the caller
   * keeps the official reading and does not treat the key as rejected. A short page ends the
   * list. A page that repeats the previous one ends the list without duplicating its rows. Five
   * distinct full pages are a cut, and the rows already read are returned with that flag.
   */
  async function classicList(
    config: UnifiConfig,
    path: string,
  ): Promise<{ rows: unknown[]; cut: boolean } | null> {
    const rows: unknown[] = [];
    let previous: unknown[] | null = null;
    for (let page = 0; page < MAX_PAGES; page++) {
      const start = page * PAGE_LIMIT;
      let response;
      try {
        // oxlint-disable-next-line eslint/no-await-in-loop -- the next page is asked only when this one is full
        response = await transport({
          origin: config.url,
          path: `${path}?_limit=${PAGE_LIMIT}&_start=${start}`,
          apiKey: config.secret,
          accept: 'application/json',
          maxBodyBytes: MAX_BODY,
        });
      } catch {
        return null;
      }
      if (response.status !== 200) return null;
      const parsed = classicRows(response.body);
      if (!parsed) return null;
      if (previous && repeatsPage(previous, parsed)) return { rows, cut: false };
      rows.push(...parsed);
      previous = parsed;
      if (parsed.length < PAGE_LIMIT) return { rows, cut: false };
    }
    return { rows, cut: true };
  }

  /** Band and signal only. Any failure drops every station, so a partial page is not applied. */
  async function enrichClients(
    config: UnifiConfig,
    clients: Map<string, NetworkClientReading>,
    gaps: Set<NetworkReadingGap>,
  ) {
    const token = await siteReference(config);
    if (!token) {
      gaps.add('measures-unavailable');
      return;
    }
    const list = await classicList(config, `/proxy/network/api/s/${token}/stat/sta`);
    if (!list) {
      gaps.add('measures-unavailable');
      return;
    }
    applyStations(clients.values(), list.rows);
    if (list.cut) gaps.add('measures-unavailable');
  }

  /** The whole raw device list, or an error. A partial list would publish the wrong totals. */
  async function rawDevices(config: UnifiConfig): Promise<unknown[]> {
    const path = (offset: number) =>
      pagePath(`/v1/sites/${config.siteId}/devices`, offset, PAGE_LIMIT);
    const first = await read(config, path(0), MAX_BODY, (body) => parsePage(body, 0, PAGE_LIMIT));
    if (first.totalCount > MAX_ROWS) throw new UnifiError('incomplete');
    const rows = [...first.rows];
    const pages = Math.ceil(first.totalCount / PAGE_LIMIT);
    for (let page = 1; page < pages; page++) {
      const offset = page * PAGE_LIMIT;
      // oxlint-disable-next-line eslint/no-await-in-loop -- the next page is asked only after this total
      const next = await read(config, path(offset), MAX_BODY, (body) =>
        parsePage(body, offset, PAGE_LIMIT),
      );
      if (next.totalCount !== first.totalCount) throw new UnifiError('unavailable');
      rows.push(...next.rows);
    }
    if (rows.length !== first.totalCount) throw new UnifiError('unavailable');
    return rows;
  }

  /** The whole device list, or an error. A partial list would publish the wrong totals. */
  async function deviceRows(config: UnifiConfig): Promise<UnifiDeviceRow[]> {
    const rows = await rawDevices(config);
    let devices: UnifiDeviceRow[];
    try {
      devices = rows.map((row) => parseDeviceRow(row));
    } catch (error) {
      if (error instanceof UnifiInvalid) throw new UnifiError('unavailable');
      throw error;
    }
    if (new Set(devices.map((device) => device.id)).size !== devices.length)
      throw new UnifiError('unavailable');
    return devices;
  }

  async function clientPage(config: UnifiConfig, offset: number) {
    return read(
      config,
      pagePath(`/v1/sites/${config.siteId}/clients`, offset, PAGE_LIMIT),
      MAX_BODY,
      (body) => parsePage(body, offset, PAGE_LIMIT),
    );
  }

  /**
   * Up to `MAX_PAGES` pages. The list can move while it is read, so a change is noted. Only the
   * first page failing yields nothing.
   */
  async function clientRows(config: UnifiConfig, gaps: Set<NetworkReadingGap>) {
    const first = await clientPage(config, 0);
    const rows = [...first.rows];
    let total = first.totalCount;
    for (let page = 1; page < MAX_PAGES && rows.length < total; page++) {
      try {
        const offset = page * PAGE_LIMIT;
        // oxlint-disable-next-line eslint/no-await-in-loop -- the next page depends on this one
        const next = await clientPage(config, offset);
        if (next.totalCount !== total) gaps.add('list-changed');
        total = next.totalCount;
        rows.push(...next.rows);
      } catch (error) {
        const failure = transportError(error);
        if (isFatal(failure)) throw failure;
        gaps.add('page-failed');
        break;
      }
    }
    if (total > MAX_ROWS) gaps.add('truncated');
    else if (!gaps.has('page-failed') && rows.length !== total) gaps.add('list-changed');
    return rows;
  }

  async function collectClients(
    input: UnifiConfig,
    internalRead = false,
  ): Promise<NetworkClientsReading> {
    const config = validate(input);
    await verifySite(config);
    const gaps = new Set<NetworkReadingGap>();
    const rows = await clientRows(config, gaps);
    const clients = new Map<string, NetworkClientReading>();
    for (const row of rows) {
      const client = parseClientRow(row);
      if (!client) {
        gaps.add('unreadable-items');
        continue;
      }
      if (clients.has(client.id)) gaps.add('list-changed');
      clients.set(client.id, client);
    }
    const found = await settle(() => deviceRows(config));
    if (found instanceof UnifiError) {
      if (isFatal(found)) throw found;
      gaps.add('access-points-unavailable');
    }
    const points = found instanceof UnifiError ? null : accessPointsOf(found);
    const names = new Map((points ?? []).map((point) => [point.id, point.name]));
    for (const client of clients.values()) {
      if (!client.accessPoint) continue;
      if (!points || !names.has(client.accessPoint.id)) {
        client.accessPoint = null;
        continue;
      }
      client.accessPoint = {
        id: client.accessPoint.id,
        name: names.get(client.accessPoint.id) ?? null,
      };
    }
    if (internalRead) {
      try {
        await enrichClients(config, clients, gaps);
      } catch (error) {
        const failure = transportError(error);
        if (isFatal(failure)) throw failure;
        gaps.add('measures-unavailable');
      }
    }
    return { clients: [...clients.values()], accessPoints: points, gaps: [...gaps] };
  }

  async function collectCounters(
    input: UnifiConfig,
    internalRead = false,
  ): Promise<NetworkCountersReading> {
    const config = validate(input);
    if (!internalRead) throw new UnifiCountersOff();
    const token = await siteReference(config);
    if (!token) throw new UnifiError('unavailable');
    const rows = await rawDevices(config);
    const ids = new Map<string, string>();
    const duplicated = new Set<string>();
    for (const row of rows) {
      const found = officialMac(row);
      if (!found) continue;
      if (ids.has(found.mac) || duplicated.has(found.mac)) {
        ids.delete(found.mac);
        duplicated.add(found.mac);
        continue;
      }
      ids.set(found.mac, found.id);
    }
    const list = await classicList(config, `/proxy/network/api/s/${token}/stat/device`);
    if (!list || list.cut) throw new UnifiError('unavailable');
    const reading = deviceCounters(list.rows, ids);
    // A well-formed empty list has no WAN to store. That is not a zero sample and not a refusal.
    // Rows that publish no counter stay unavailable, so a moved field is not a silent empty site.
    if (!reading && list.rows.length === 0) return { uptimeSeconds: null, interfaces: [] };
    if (!reading) throw new UnifiError('unavailable');
    return reading;
  }

  return {
    type: unifiDefinition.type,
    label: unifiDefinition.label,
    capabilities: unifiDefinition.capabilities,
    validate,
    collectClients,
    collectCounters,
    async collect(input) {
      const config = validate(input);
      await verifySite(config);
      const site = `/v1/sites/${config.siteId}`;
      const [info, deviceResult, clients] = await Promise.all([
        settle(() =>
          read(config, `${BASE}/v1/info`, SMALL_BODY, (body) => {
            const version = parseInfo(body);
            // A version that repeats the key is not shown. The key must not leave this function.
            if (version.includes(config.secret)) throw new UnifiInvalid();
            return version;
          }),
        ),
        settle(async () => summarizeDevices(await deviceRows(config))),
        settle(() =>
          read(config, pagePath(`${site}/clients`, 0, 0), MAX_BODY, (body) =>
            parseClientCount(body),
          ),
        ),
      ]);
      const fatal = [info, deviceResult, clients].find(
        (value): value is UnifiError => value instanceof UnifiError && isFatal(value),
      );
      if (fatal) throw fatal;

      const unavailable: UnifiUnavailable = {};
      let clientData: UnifiSummary['clients'] = null;
      if (clients instanceof UnifiError) unavailable.clients = 'failed';
      else if (clients === 'not-reported') unavailable.clients = 'not-reported';
      else clientData = { total: clients };
      let deviceData: UnifiSummary['devices'] = null;
      if (deviceResult instanceof UnifiError)
        unavailable.devices = deviceResult.kind === 'incomplete' ? 'incomplete' : 'failed';
      else deviceData = deviceResult;
      if (!clientData && !deviceData) {
        const reason = info instanceof UnifiError ? info : new UnifiError('unavailable');
        throw reason;
      }
      return {
        applicationVersion: typeof info === 'string' ? info : null,
        clients: clientData,
        devices: deviceData,
        unavailable,
      };
    },
  };
}
