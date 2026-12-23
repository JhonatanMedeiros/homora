import { hasControlChars, parseHttpUrl } from '@homora/utils';
import type { IntegrationAdapter, IntegrationTransport, InputErrorFactory } from '../../backend.js';
import {
  FRIGATE_EVENT_PAGE,
  FRIGATE_MAX_EVENT_PAGES,
  parseCameras,
  parseEventPage,
  summarize,
  type EventReading,
  type Summary,
} from './contracts.js';
import { frigateDefinition } from './definition.js';

export type Config = { url: string; username: string; secret: string; cookieName?: string };

const USERNAME = /^[A-Za-z0-9._-]{1,64}$/;
const COOKIE_NAME = /^[a-z_]{1,64}$/;
const WINDOW_SECONDS = 86_400;

export class FrigateError extends Error {
  readonly kind: 'auth' | 'rate-limited' | 'unavailable';
  readonly retryAfterSeconds?: number;

  constructor(kind: 'auth' | 'rate-limited' | 'unavailable', retryAfterSeconds?: number) {
    super(
      kind === 'auth'
        ? 'Frigate rejected the credentials.'
        : kind === 'rate-limited'
          ? 'Frigate rate limit reached. Try again later.'
          : 'Could not query Frigate.',
    );
    this.name = 'FrigateError';
    this.kind = kind;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function createFrigateAdapter(
  transport: IntegrationTransport,
  inputError: InputErrorFactory,
  now: () => number = Date.now,
): IntegrationAdapter<Config, Summary> {
  function validate(config: Config): Config {
    if (!config || typeof config !== 'object') throw inputError('invalid-data');
    const url = parseHttpUrl(config.url, {
      httpsOnly: true,
      allowPath: false,
      allowQuery: false,
      allowHash: false,
      maxLength: 2048,
    });
    if (!url) throw inputError('https-url-required');
    if (typeof config.username !== 'string' || !USERNAME.test(config.username))
      throw inputError('invalid-config');
    if (config.cookieName && !COOKIE_NAME.test(config.cookieName))
      throw inputError('invalid-config');
    if (
      typeof config.secret !== 'string' ||
      config.secret.length === 0 ||
      config.secret.length > 256 ||
      hasControlChars(config.secret)
    )
      throw inputError('invalid-token');
    return {
      url: url.origin,
      username: config.username,
      secret: config.secret,
      ...(config.cookieName ? { cookieName: config.cookieName } : {}),
    };
  }

  async function read(origin: string, path: string) {
    let response;
    try {
      response = await transport({ origin, path, maxBodyBytes: 2_000_000 });
    } catch (error) {
      // A rejected login must pause reads: Frigate rate limits the login route.
      throw new FrigateError(
        error instanceof Error && error.message === 'Integration authentication failed.'
          ? 'auth'
          : 'unavailable',
      );
    }
    if (response.status === 401 || response.status === 403) throw new FrigateError('auth');
    if (response.status === 429) throw new FrigateError('rate-limited', response.retryAfterSeconds);
    if (response.status !== 200) throw new FrigateError('unavailable');
    return response.body;
  }

  /** The last 24 hours, newest first, paged by start time up to a fixed ceiling. */
  async function recentEvents(config: Config) {
    const end = Math.floor(now() / 1000);
    const events: EventReading[] = [];
    let before = end;
    for (let page = 0; page < FRIGATE_MAX_EVENT_PAGES; page += 1) {
      // `include_thumbnails` defaults to 1 in Frigate and must be turned off explicitly.
      const query = new URLSearchParams({
        after: String(end - WINDOW_SECONDS),
        before: String(before),
        limit: String(FRIGATE_EVENT_PAGE),
        include_thumbnails: '0',
      });
      // oxlint-disable-next-line eslint/no-await-in-loop -- the next page starts where this ends
      const found = parseEventPage(await read(config.url, `/api/events?${query}`), config.secret);
      events.push(...found);
      if (found.length < FRIGATE_EVENT_PAGE) return { events, truncated: false };
      const oldest = Math.min(...found.map(({ start }) => start));
      if (oldest >= before) break;
      before = oldest;
    }
    return { events, truncated: true };
  }

  return {
    type: frigateDefinition.type,
    label: frigateDefinition.label,
    capabilities: frigateDefinition.capabilities,
    validate,
    async collect(config) {
      const safe = validate(config);
      const settings = await read(safe.url, '/api/config');
      const stats = await read(safe.url, '/api/stats');
      const cameras = parseCameras(settings, stats, safe.secret);
      const { events, truncated } = await recentEvents(safe);
      return summarize(cameras, events, truncated);
    },
  };
}
