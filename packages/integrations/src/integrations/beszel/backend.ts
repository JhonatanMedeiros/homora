import { hasControlChars, parseHttpUrl } from '@homora/utils';
import type { IntegrationAdapter, IntegrationTransport, InputErrorFactory } from '../../backend.js';
import {
  BESZEL_MAX_PAGES,
  parseSystemPage,
  summarize,
  systemsPath,
  type Summary,
  type SystemReading,
} from './contracts.js';
import { beszelDefinition } from './definition.js';

export type Config = { url: string; identity: string; secret: string };

const EMAIL = /^[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9.-]{1,190}\.[A-Za-z]{2,24}$/;

export class BeszelError extends Error {
  readonly kind: 'auth' | 'rate-limited' | 'unavailable';
  readonly retryAfterSeconds?: number;

  constructor(kind: 'auth' | 'rate-limited' | 'unavailable', retryAfterSeconds?: number) {
    super(
      kind === 'auth'
        ? 'Beszel rejected the credentials.'
        : kind === 'rate-limited'
          ? 'Beszel rate limit reached. Try again later.'
          : 'Could not query Beszel.',
    );
    this.name = 'BeszelError';
    this.kind = kind;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function createBeszelAdapter(
  transport: IntegrationTransport,
  inputError: InputErrorFactory,
  now: () => number = Date.now,
): IntegrationAdapter<Config, Summary> & {
  systems: (config: Config) => Promise<SystemReading[]>;
} {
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
    if (
      typeof config.identity !== 'string' ||
      config.identity.length > 254 ||
      !EMAIL.test(config.identity) ||
      hasControlChars(config.identity)
    )
      throw inputError('invalid-config');
    if (
      typeof config.secret !== 'string' ||
      config.secret.length === 0 ||
      config.secret.length > 256 ||
      hasControlChars(config.secret)
    )
      throw inputError('invalid-token');
    return { url: url.origin, identity: config.identity, secret: config.secret };
  }

  /** Every system the hub lists. A partial answer is refused rather than returned. */
  async function systems(config: Config) {
    const safe = validate(config);
    const found = [];
    let expectedTotal: number | null = null;
    for (let page = 1; page <= BESZEL_MAX_PAGES; page += 1) {
      let response;
      try {
        // oxlint-disable-next-line eslint/no-await-in-loop -- the next page depends on this page's total
        response = await transport({
          origin: safe.url,
          path: systemsPath(page),
          maxBodyBytes: 1_048_576,
        });
      } catch {
        throw new BeszelError('unavailable');
      }
      if (response.status === 401 || response.status === 403) throw new BeszelError('auth');
      if (response.status === 429)
        throw new BeszelError('rate-limited', response.retryAfterSeconds);
      if (response.status !== 200) throw new BeszelError('unavailable');
      const list = parseSystemPage(response.body, now(), safe.secret);
      if (list.page !== page) throw new Error('Invalid response from Beszel.');
      if (expectedTotal === null) expectedTotal = list.totalItems;
      else if (list.totalItems !== expectedTotal) throw new Error('Invalid response from Beszel.');
      if (Math.ceil(expectedTotal / list.perPage) > BESZEL_MAX_PAGES)
        throw new Error('Invalid response from Beszel.');
      found.push(...list.items);
      if (found.length > expectedTotal) throw new Error('Invalid response from Beszel.');
      if (found.length === expectedTotal) break;
      if (list.items.length < list.perPage || page >= list.totalPages)
        throw new Error('Invalid response from Beszel.');
    }
    if (expectedTotal === null || found.length !== expectedTotal)
      throw new Error('Invalid response from Beszel.');
    return found;
  }

  return {
    type: beszelDefinition.type,
    label: beszelDefinition.label,
    capabilities: beszelDefinition.capabilities,
    validate,
    systems,
    async collect(config) {
      return summarize(await systems(config));
    },
  };
}
