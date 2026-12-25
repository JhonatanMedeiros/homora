import { hasControlChars, parseHttpUrl } from '@homora/utils';
import type { IntegrationAdapter, IntegrationTransport, InputErrorFactory } from '../../backend.js';
import type {
  NetworkClientReading,
  NetworkClientsReading,
  NetworkReadFailure,
  NetworkReadingGap,
} from '../../network-clients.js';
import {
  CLIENT_MAX_PAGES,
  CLIENT_PAGE_SIZE,
  accessPointsOf,
  parseClientPage,
  parseClientRow,
} from './client-contracts.js';
import { omadaDefinition } from './definition.js';
import {
  ALERT_PAGE_SIZE,
  ALERT_WINDOW_HOURS,
  AUTH_ERROR_CODES,
  DEVICE_MAX_PAGES,
  DEVICE_PAGE_SIZE,
  OMADA_ID_PATTERN,
  RATE_LIMIT_CODE,
  SITE_MAX_PAGES,
  SITE_PAGE_SIZE,
  OmadaInvalid,
  addDevices,
  emptyDevices,
  parseAlerts,
  parseClients,
  parseCollection,
  parseDevicePage,
  parseEnvelope,
  parseSiteIds,
  type OmadaDeviceRow,
  type OmadaSummary,
  type OmadaUnavailable,
} from './contracts.js';

export type OmadaConfig = {
  url: string;
  omadacId: string;
  siteId: string;
  tokenId: string;
  secret: string;
};

/** Per-response cap (2 MB at most) and the number of requests allowed in flight at once. */
const MAX_BODY = 2_000_000;
const SMALL_BODY = 262_144;
const CONCURRENCY = 4;
const credential = /^[\u0021-\u007E]{1,256}$/;

export type OmadaErrorKind =
  | 'auth'
  | 'rate-limited'
  | 'certificate'
  | 'site'
  | 'incomplete'
  | 'refused'
  | 'unavailable';
/** Fixed messages only: the Controller's text, status text and transport errors never reach them. */
const MESSAGES: Record<OmadaErrorKind, string> = {
  auth: 'Omada rejected the credentials or permissions.',
  'rate-limited': 'Omada is limiting requests; try again later.',
  certificate:
    'The Omada certificate could not be verified. Add the CA that signed it to the connection and use a name listed in the certificate.',
  site: 'The Omada site was not found or is not accessible.',
  incomplete: 'The Omada list is longer than Homora reads.',
  refused: 'Omada refused the request.',
  unavailable: 'Could not query Omada.',
};
export class OmadaError extends Error {
  readonly kind: OmadaErrorKind;
  readonly retryAfterSeconds?: number;
  constructor(kind: OmadaErrorKind, retryAfterSeconds?: number) {
    super(MESSAGES[kind]);
    this.kind = kind;
    this.retryAfterSeconds = retryAfterSeconds;
    this.name = 'OmadaError';
  }
  /** The reason an individual collection reports to the host. */
  get networkFailure(): NetworkReadFailure {
    return this.kind === 'incomplete' ? 'unavailable' : this.kind;
  }
}
const CERTIFICATE_CODES =
  /^(?:ERR_TLS_CERT_ALTNAME_INVALID|CERT_[A-Z_]+|DEPTH_ZERO_SELF_SIGNED_CERT|SELF_SIGNED_CERT_IN_CHAIN|UNABLE_TO_(?:VERIFY_LEAF_SIGNATURE|GET_ISSUER_CERT(?:_LOCALLY)?)|ERR_SSL_[A-Z_]+)$/;

/** Maps a thrown transport error to a fixed error; only the error code is inspected. */
function transportError(error: unknown): OmadaError {
  if (error instanceof OmadaError) return error;
  const code = (error as { code?: unknown } | null)?.code;
  if (typeof code === 'string' && CERTIFICATE_CODES.test(code))
    return new OmadaError('certificate');
  const message = error instanceof Error ? error.message : '';
  if (message === 'Integration authentication rate limited.') return new OmadaError('rate-limited');
  if (message.startsWith('Integration authentication')) return new OmadaError('auth');
  return new OmadaError('unavailable');
}

/** These failures affect every section, so they fail the whole observation. */
const isFatal = (error: OmadaError) =>
  error.kind === 'auth' || error.kind === 'rate-limited' || error.kind === 'certificate';
const settle = async <T>(task: () => Promise<T>): Promise<T | OmadaError> => {
  try {
    return await task();
  } catch (error) {
    return transportError(error);
  }
};

const verified = new WeakMap<IntegrationTransport, Set<string>>();

export function createOmadaAdapter(
  transport: IntegrationTransport,
  inputError: InputErrorFactory,
  now: () => number = Date.now,
): IntegrationAdapter<OmadaConfig, OmadaSummary> & {
  collectClients(config: OmadaConfig): Promise<NetworkClientsReading>;
} {
  function validate(config: OmadaConfig): OmadaConfig {
    if (!config || typeof config !== 'object') throw inputError('invalid-data');
    const url = parseHttpUrl(config.url, {
      httpsOnly: true,
      allowPath: false,
      allowQuery: false,
      allowHash: false,
      maxLength: 2048,
    });
    if (!url) throw inputError('https-url-required');
    // Both identifiers end up in a request path, so only a strict allow-list is accepted.
    if (typeof config.omadacId !== 'string' || !OMADA_ID_PATTERN.test(config.omadacId))
      throw inputError('invalid-config');
    if (typeof config.siteId !== 'string' || !OMADA_ID_PATTERN.test(config.siteId))
      throw inputError('invalid-config');
    for (const value of [config.tokenId, config.secret])
      if (typeof value !== 'string' || !credential.test(value) || hasControlChars(value))
        throw inputError('invalid-token');
    return {
      url: url.origin,
      omadacId: config.omadacId,
      siteId: config.siteId,
      tokenId: config.tokenId,
      secret: config.secret,
    };
  }

  async function get(config: OmadaConfig, path: string, maxBodyBytes: number) {
    let response;
    try {
      response = await transport({ origin: config.url, path, maxBodyBytes });
    } catch (error) {
      throw transportError(error);
    }
    if (response.status === 401) throw new OmadaError('auth');
    if (response.status === 429) throw new OmadaError('rate-limited', response.retryAfterSeconds);
    if (response.status === 403) throw new OmadaError('refused');
    if (response.status !== 200) throw new OmadaError('unavailable');
    // HTTP 200 can still carry an error.
    try {
      const { errorCode } = parseEnvelope(response.body);
      if (errorCode === RATE_LIMIT_CODE)
        throw new OmadaError('rate-limited', response.retryAfterSeconds);
      if (AUTH_ERROR_CODES.includes(errorCode)) throw new OmadaError('auth');
    } catch (error) {
      if (error instanceof OmadaError) throw error;
      throw new OmadaError('unavailable');
    }
    return response.body;
  }
  /** Parses with a contract parser; any invalid or error envelope becomes an unavailable section. */
  async function read<T>(
    config: OmadaConfig,
    path: string,
    maxBodyBytes: number,
    parse: (body: unknown) => T,
  ): Promise<T> {
    const body = await get(config, path, maxBodyBytes);
    try {
      return parse(body);
    } catch (error) {
      if (error instanceof OmadaInvalid) throw new OmadaError('unavailable');
      throw error;
    }
  }

  /** The site must be in the authenticated list. The list is read completely or not at all. */
  async function verifySite(config: OmadaConfig, base: string) {
    const known = verified.get(transport) ?? new Set<string>();
    verified.set(transport, known);
    const key = `${config.omadacId}/${config.siteId}`;
    if (known.has(key)) return;
    for (let page = 1; page <= SITE_MAX_PAGES; page++) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- paging stops at the page that has the site
      const { totalRows, ids } = await read(
        config,
        `${base}/sites?page=${page}&pageSize=${SITE_PAGE_SIZE}`,
        SMALL_BODY,
        (body) => parseSiteIds(body, page),
      );
      if (ids.includes(config.siteId)) {
        known.add(key);
        return;
      }
      if (page * SITE_PAGE_SIZE >= totalRows) throw new OmadaError('site');
    }
    // A longer list cannot be read within the bound: never guess that the site is absent.
    throw new OmadaError('unavailable');
  }

  /** The whole device list of the site, or an error: a partial one would give wrong totals. */
  async function deviceRows(config: OmadaConfig, base: string): Promise<OmadaDeviceRow[]> {
    const path = (page: number) => `${base}/devices?page=${page}&pageSize=${DEVICE_PAGE_SIZE}`;
    const first = await read(config, path(1), MAX_BODY, (body) => parseDevicePage(body, 1));
    if (first.totalRows > DEVICE_MAX_PAGES * DEVICE_PAGE_SIZE) throw new OmadaError('incomplete');
    const pages = Math.ceil(first.totalRows / DEVICE_PAGE_SIZE);
    const all = [...first.devices];
    for (let from = 2; from <= pages; from += CONCURRENCY) {
      const numbers = Array.from(
        { length: Math.min(CONCURRENCY, pages - from + 1) },
        (_, index) => from + index,
      );
      // oxlint-disable-next-line eslint/no-await-in-loop -- one bounded batch of pages at a time
      const results = await Promise.all(
        numbers.map((page) =>
          read(config, path(page), MAX_BODY, (body) => parseDevicePage(body, page)),
        ),
      );
      for (const result of results) {
        // A changing total means the list moved while it was read.
        if (result.totalRows !== first.totalRows) throw new OmadaError('unavailable');
        all.push(...result.devices);
      }
    }
    if (new Set(all.map(({ mac }) => mac)).size !== all.length || all.length !== first.totalRows)
      throw new OmadaError('unavailable');
    return all;
  }

  async function devices(config: OmadaConfig, base: string): Promise<OmadaSummary['devices']> {
    const summary = emptyDevices();
    addDevices(summary, await deviceRows(config, base));
    return summary;
  }

  /** One page of clients; a Controller that answers with an error code refused to list them. */
  async function clientPage(config: OmadaConfig, site: string, page: number) {
    const path = `${site}/clients?page=${page}&pageSize=${CLIENT_PAGE_SIZE}`;
    const body = await get(config, path, MAX_BODY);
    if (parseEnvelope(body).errorCode !== 0) throw new OmadaError('refused');
    try {
      return parseClientPage(body, page);
    } catch {
      throw new OmadaError('unavailable');
    }
  }

  /**
   * Up to `CLIENT_MAX_PAGES` pages, one at a time. The list moves while it is read, so a change is
   * noted rather than refused; the first page failing is the only failure that yields nothing.
   */
  async function clientRows(config: OmadaConfig, site: string, gaps: Set<NetworkReadingGap>) {
    const first = await clientPage(config, site, 1);
    const rows = [...first.rows];
    let total = first.totalRows;
    let received = first.rows.length;
    for (let page = 2; page <= CLIENT_MAX_PAGES; page++) {
      if (received < CLIENT_PAGE_SIZE || rows.length >= total) break;
      try {
        // oxlint-disable-next-line eslint/no-await-in-loop -- the next page depends on this one
        const next = await clientPage(config, site, page);
        if (next.totalRows !== total) gaps.add('list-changed');
        total = next.totalRows;
        received = next.rows.length;
        rows.push(...next.rows);
      } catch (error) {
        const failure = transportError(error);
        if (isFatal(failure)) throw failure;
        gaps.add('page-failed');
        return rows;
      }
    }
    if (total > CLIENT_MAX_PAGES * CLIENT_PAGE_SIZE) gaps.add('truncated');
    // The pages do not add up to what was announced, with no page left to ask for.
    else if (rows.length !== total) gaps.add('list-changed');
    return rows;
  }

  /** An empty list is only "nobody connected" when the Controller says it records clients. */
  async function emptyListGap(
    config: OmadaConfig,
    base: string,
  ): Promise<NetworkReadingGap | null> {
    const state = await settle(async () =>
      parseCollection(await get(config, `${base}/controller/client/history-enable`, SMALL_BODY)),
    );
    if (state instanceof OmadaError && isFatal(state)) throw state;
    if (state === 'enabled') return null;
    return state === 'disabled' ? 'collection-disabled' : 'collection-unknown';
  }

  async function collectClients(input: OmadaConfig): Promise<NetworkClientsReading> {
    const config = validate(input);
    const base = `/openapi/v1/${config.omadacId}`;
    const site = `${base}/sites/${config.siteId}`;
    await verifySite(config, base);
    const gaps = new Set<NetworkReadingGap>();
    const rows = await clientRows(config, site, gaps);
    const clients = new Map<string, NetworkClientReading>();
    for (const row of rows) {
      const parsed = parseClientRow(row);
      if (!parsed) {
        gaps.add('unreadable-items');
        continue;
      }
      if (!parsed.onlineKnown) gaps.add('presence-unknown');
      // A client listed twice took the place of one that was not read.
      if (clients.has(parsed.client.id)) gaps.add('list-changed');
      clients.set(parsed.client.id, parsed.client);
    }
    if (rows.length === 0) {
      const gap = await emptyListGap(config, base);
      if (gap) gaps.add(gap);
    }
    const found = await settle(() => deviceRows(config, site));
    if (found instanceof OmadaError) {
      if (isFatal(found)) throw found;
      gaps.add('access-points-unavailable');
    }
    return {
      clients: [...clients.values()],
      accessPoints: found instanceof OmadaError ? null : accessPointsOf(found),
      gaps: [...gaps],
    };
  }

  return {
    type: omadaDefinition.type,
    label: omadaDefinition.label,
    capabilities: omadaDefinition.capabilities,
    validate,
    collectClients,
    async collect(input) {
      const config = validate(input);
      const base = `/openapi/v1/${config.omadacId}`;
      const site = `${base}/sites/${config.siteId}`;
      await verifySite(config, base);
      const end = now();
      const window = { start: end - ALERT_WINDOW_HOURS * 3_600_000, end };
      const alertPath =
        `${site}/logs/alerts?page=1&pageSize=${ALERT_PAGE_SIZE}` +
        `&filters.timeStart=${window.start}&filters.timeEnd=${window.end}&filters.resolved=false`;
      const [clients, collection, deviceResult, alerts] = await Promise.all([
        settle(() =>
          read(config, `${site}/clients?page=1&pageSize=1`, SMALL_BODY, (body) =>
            parseClients(body, 1),
          ),
        ),
        settle(async () =>
          parseCollection(
            await get(config, `${base}/controller/client/history-enable`, SMALL_BODY),
          ),
        ),
        settle(() => devices(config, site)),
        settle(() => read(config, alertPath, SMALL_BODY, (body) => parseAlerts(body, window))),
      ]);
      const failures = [clients, collection, deviceResult, alerts].filter(
        (value): value is OmadaError => value instanceof OmadaError,
      );
      // Credentials, TLS and rate limits are fatal for every section: never a partial success.
      const fatal = failures.find((error) => isFatal(error));
      if (fatal) throw fatal;

      const unavailable: OmadaUnavailable = {};
      // A failed or unreadable switch state is unknown, not disabled.
      const state = collection instanceof OmadaError ? 'unknown' : collection;
      let clientData: OmadaSummary['clients'] = null;
      if (clients instanceof OmadaError) unavailable.clients = 'failed';
      else if (state === 'disabled') unavailable.clients = 'collection-disabled';
      // Without a readable switch a zero is ambiguous; a positive count shows data is collected.
      else if (state === 'unknown' && !clients?.total) unavailable.clients = 'collection-unknown';
      else if (clients === null) unavailable.clients = 'not-reported';
      else clientData = clients;
      let deviceData: OmadaSummary['devices'] = null;
      if (deviceResult instanceof OmadaError)
        unavailable.devices = deviceResult.kind === 'incomplete' ? 'incomplete' : 'failed';
      else deviceData = deviceResult;
      let alertData: OmadaSummary['alerts'] = null;
      if (alerts instanceof OmadaError) unavailable.alerts = 'failed';
      else alertData = alerts;
      // Nothing usable: an all-failed observation must fail, never become a cached success.
      if (!clientData && !deviceData && !alertData) throw new OmadaError('unavailable');
      return {
        clients: clientData,
        clientCollection: state,
        devices: deviceData,
        alerts: alertData,
        unavailable,
      };
    },
  };
}
