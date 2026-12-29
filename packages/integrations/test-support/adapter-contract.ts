/**
 * Reusable contract test for integration adapters. Test-only helper: it imports vitest and is
 * never part of the runtime path. See docs/adapters.md.
 *
 *   runAdapterContract({ name, create, validConfig, secrets, invalidConfigs, fixtures, ... })
 *
 * The harness drives the adapter through a fake transport and enforces the security rules every
 * adapter must keep: validated input, GET-only requests through the shared transport, a path built
 * only from validated config, no secrets in data or errors, generic errors that never echo the
 * remote body, and bounded output.
 */
import { inspect } from 'node:util';
import { describe, expect, it, vi } from 'vitest';
import type { IntegrationAdapter } from '../src/backend.js';
import { createWidgetRenderer } from '../src/frontend-catalog.js';
import { integrationWidgetFields } from '../src/integration-manifest.js';

export type FakeRequest = {
  origin: string;
  path: string;
  authorization?: string;
  apiKey?: string;
  maxBodyBytes?: number;
};
export type FakeResponse = { status: number; body: unknown };
export type FakeTransport = (request: FakeRequest) => Promise<FakeResponse>;

/** Marker placed in every remote body; it must never reach a thrown error message. */
export const REMOTE_BODY_MARKER = 'REMOTE-BODY-MARKER-9f3a';

/** Values that must never be accepted where they end up in a request path. */
export const HOSTILE_PATH_VALUES: readonly string[] = [
  '../x',
  'a/../b',
  'a?b=1',
  'a#b',
  'a%2fb',
  'a%2Fb',
  'a b',
  ' a',
  'a\tb',
  'a\nb',
  'a\r\nb',
  'a\u0000b',
  'a/b',
  'a\\b',
  '',
];

const MAX_STRING = 4096;
const MAX_ARRAY = 1000;

export type AdapterContractOptions<Config, Data> = {
  /** Display name for the test suite. */
  name: string;
  create: (transport: FakeTransport) => IntegrationAdapter<Config, Data>;
  /** A config the adapter accepts. */
  validConfig: Config;
  /** Secret values inside `validConfig` (tokens, passwords). They must never leak. */
  secrets: readonly string[];
  /** Configs `validate` must reject: malformed, credentials in URL, bad schemes, oversized. */
  invalidConfigs: readonly { label: string; config: unknown }[];
  /** Config fields that end up in a request path (slug, entity id). Hostile values must be rejected. */
  pathFields?: readonly (keyof Config & string)[];
  fixtures: {
    /** A recorded or documented 200 body, and the data the adapter must return for it. */
    valid: { body: unknown; expected: Data };
    /** 200 bodies with the wrong shape. */
    wrongShape: readonly { label: string; body: unknown }[];
    /** 200 bodies whose fields exceed the adapter's bounds. */
    oversized: readonly { label: string; body: unknown }[];
    /** Builds a 200 body that echoes the secret back; the adapter must reject it or drop it. */
    echoSecret?: (secret: string) => unknown;
  };
  /** The adapter must reject 401 and 403 (default true). */
  authenticated?: boolean;
  /**
   * Whether the adapter converts a thrown transport error into a fixed message (default true).
   * An adapter may opt out only when the shared transport already throws fixed strings; say why.
   */
  sanitizesTransportErrors?: boolean;
};

/** Throws when the output is not bounded: long strings, huge arrays, non-finite numbers. */
export function assertBounded(value: unknown, depth = 0) {
  expect(depth).toBeLessThanOrEqual(8);
  expect(typeof value !== 'string' || value.length <= MAX_STRING).toBe(true);
  expect(typeof value !== 'number' || Number.isFinite(value)).toBe(true);
  expect(!Array.isArray(value) || value.length <= MAX_ARRAY).toBe(true);
  const items = Array.isArray(value)
    ? value
    : value && typeof value === 'object'
      ? Object.values(value)
      : [];
  items.forEach((item) => assertBounded(item, depth + 1));
}

/** Rules for each request an adapter makes, regardless of the adapter. */
export function assertRequestIsSafe(request: FakeRequest, secrets: readonly string[]) {
  expect(
    Object.keys(request).every((key) =>
      ['origin', 'path', 'authorization', 'apiKey', 'maxBodyBytes'].includes(key),
    ),
  ).toBe(true);
  expect(new URL(request.origin).origin).toBe(request.origin);
  expect(['http:', 'https:']).toContain(new URL(request.origin).protocol);
  // Absolute path, visible ASCII only (no whitespace or control characters), no fragment, no
  // dot segments, no encoded separators: it can only address the intended resource.
  expect(request.path).toMatch(/^\/[!-~]*$/);
  expect(request.path).not.toContain('#');
  expect(request.path.split('?')[0]!.split('/')).not.toContain('..');
  expect(request.path).not.toMatch(/%2f|%5c|%00/i);
  expect((request.authorization ?? '').length).toBeLessThanOrEqual(4096);
  expect(request.authorization ?? '').not.toMatch(/[\r\n]/);
  expect(request.maxBodyBytes === undefined || Number.isSafeInteger(request.maxBodyBytes)).toBe(
    true,
  );
  expect(request.maxBodyBytes ?? 1).toBeGreaterThan(0);
  expect(request.maxBodyBytes ?? 1).toBeLessThanOrEqual(2_000_000);
  expect((request.apiKey ?? '').length).toBeLessThanOrEqual(4096);
  expect(request.apiKey ?? '').not.toMatch(/[\r\n]/);
  for (const secret of secrets) {
    expect(request.origin).not.toContain(secret);
    expect(request.path).not.toContain(secret);
  }
}

export function runAdapterContract<Config, Data>(options: AdapterContractOptions<Config, Data>) {
  const { validConfig, secrets, fixtures } = options;
  const sanitizes = options.sanitizesTransportErrors ?? true;
  const respond = (response: FakeResponse) => {
    const transport = vi.fn<FakeTransport>(async () => response);
    return { transport, adapter: options.create(transport) };
  };
  const rejection = async (adapter: IntegrationAdapter<Config, Data>, config = validConfig) => {
    try {
      await adapter.collect(config);
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
    throw new Error('Expected the adapter to reject.');
  };
  const expectGeneric = (message: string) => {
    expect(message).not.toContain(REMOTE_BODY_MARKER);
    for (const secret of secrets) expect(message).not.toContain(secret);
    expect(message.length).toBeLessThan(200);
  };

  describe(`adapter contract: ${options.name}`, () => {
    describe('metadata', () => {
      it('declares a type, a label and capabilities and no secrets', () => {
        const adapter = options.create(vi.fn());
        expect(adapter.type).toMatch(/^[a-z0-9-]{2,40}$/);
        expect(adapter.label.length).toBeGreaterThan(0);
        expect(adapter.capabilities.length).toBeGreaterThan(0);
        const metadata = JSON.stringify([adapter.type, adapter.label, adapter.capabilities]);
        for (const secret of secrets) expect(metadata).not.toContain(secret);
      });
    });

    describe('validate', () => {
      it('accepts the valid config without changing its meaning', () => {
        expect(() => options.create(vi.fn()).validate(validConfig)).not.toThrow();
      });
      for (const { label, config } of options.invalidConfigs)
        it(`rejects ${label}`, async () => {
          const { transport, adapter } = respond({ status: 200, body: {} });
          expect(() => adapter.validate(config as Config)).toThrow(Error);
          await expect(adapter.collect(config as Config)).rejects.toThrow(Error);
          expect(transport).not.toHaveBeenCalled();
        });
      for (const field of options.pathFields ?? [])
        for (const value of HOSTILE_PATH_VALUES)
          it(`rejects ${JSON.stringify(value)} in ${field} before any request`, async () => {
            const { transport, adapter } = respond({ status: 200, body: {} });
            const config = { ...validConfig, [field]: value } as Config;
            expect(() => adapter.validate(config)).toThrow(Error);
            await expect(adapter.collect(config)).rejects.toThrow(Error);
            expect(transport).not.toHaveBeenCalled();
          });
    });

    describe('request', () => {
      it('uses only the whitelisted shape, a safe path, and never leaks secrets into it', async () => {
        const { transport, adapter } = respond({ status: 200, body: fixtures.valid.body });
        await adapter.collect(validConfig);
        expect(transport).toHaveBeenCalled();
        for (const [request] of transport.mock.calls) assertRequestIsSafe(request, secrets);
      });
      it('does not log credentials during a successful or failed collection', async () => {
        const logs = [
          vi.spyOn(console, 'log').mockImplementation(() => {}),
          vi.spyOn(console, 'warn').mockImplementation(() => {}),
          vi.spyOn(console, 'error').mockImplementation(() => {}),
          vi.spyOn(console, 'debug').mockImplementation(() => {}),
          vi.spyOn(console, 'info').mockImplementation(() => {}),
        ];
        try {
          await respond({ status: 200, body: fixtures.valid.body }).adapter.collect(validConfig);
          await rejection(respond({ status: 500, body: { marker: REMOTE_BODY_MARKER } }).adapter);
          const output = inspect(
            logs.flatMap((spy) => spy.mock.calls),
            { depth: 10 },
          );
          for (const secret of secrets) expect(output).not.toContain(secret);
        } finally {
          logs.forEach((spy) => spy.mockRestore());
        }
      });
    });

    describe('responses', () => {
      it('maps the valid fixture to the expected bounded data without secrets', async () => {
        const { adapter } = respond({ status: 200, body: fixtures.valid.body });
        const data = await adapter.collect(validConfig);
        expect(data).toEqual(fixtures.valid.expected);
        assertBounded(data);
        for (const secret of secrets) expect(JSON.stringify(data)).not.toContain(secret);
      });
      it('lets a person hide every value its widget shows, warnings aside', async () => {
        const { adapter } = respond({ status: 200, body: fixtures.valid.body });
        const data = await adapter.collect(validConfig);
        const renderer = createWidgetRenderer((key, fallback) => fallback ?? key, {
          number: String,
          bytes: String,
        });
        const stats = renderer.stats(adapter.type, JSON.parse(JSON.stringify(data)));
        const declared = [...integrationWidgetFields(adapter.type).map(({ id }) => id), 'notice'];
        expect(stats).not.toBeNull();
        for (const stat of stats ?? []) expect(declared).toContain(stat.field);
      });
      for (const { label, body } of fixtures.wrongShape)
        it(`rejects a 200 with the wrong shape: ${label}`, async () => {
          const { adapter } = respond({ status: 200, body });
          expectGeneric(await rejection(adapter));
        });
      for (const { label, body } of fixtures.oversized)
        it(`rejects a 200 with oversized fields: ${label}`, async () => {
          const { adapter } = respond({ status: 200, body });
          expectGeneric(await rejection(adapter));
        });
      it('rejects a 200 whose body is missing or not an object', async () => {
        const messages = await Promise.all(
          [null, undefined, '<html>not json</html>', 42, true].map(async (body) => {
            const { adapter } = respond({ status: 200, body });
            return rejection(adapter);
          }),
        );
        for (const message of messages) expectGeneric(message);
      });
      for (const secret of secrets)
        it.skipIf(!fixtures.echoSecret)(
          'never returns a secret echoed by the remote service',
          async () => {
            const { adapter } = respond({ status: 200, body: fixtures.echoSecret!(secret) });
            try {
              const data = await adapter.collect(validConfig);
              expect(JSON.stringify(data)).not.toContain(secret);
            } catch (error) {
              expectGeneric(error instanceof Error ? error.message : String(error));
            }
          },
        );
      const statuses = [
        ...(options.authenticated === false ? [] : [401, 403]),
        404,
        429,
        500,
        502,
        503,
        204,
        302,
      ];
      for (const status of statuses)
        it(`rejects HTTP ${status} with a generic error that does not echo the body`, async () => {
          const { adapter } = respond({ status, body: { message: REMOTE_BODY_MARKER } });
          expectGeneric(await rejection(adapter));
        });
      it('rejects a network error or timeout', async () => {
        const messages = ['Timeout exceeded.', 'Connection failed.', 'ECONNRESET'];
        const texts = await Promise.all(
          messages.map(async (message) => {
            const adapter = options.create(async () => {
              throw new Error(message);
            });
            return rejection(adapter);
          }),
        );
        for (const [index, text] of texts.entries()) {
          expectGeneric(text);
          expect(!sanitizes || text !== messages[index]).toBe(true);
        }
      });
      it.skipIf(!sanitizes)('does not forward text thrown by the transport', async () => {
        const adapter = options.create(async () => {
          throw new Error(`failed ${secrets.join(' ')} ${REMOTE_BODY_MARKER}`);
        });
        expectGeneric(await rejection(adapter));
      });
      it('rejects an invalid-JSON signal from the transport', async () => {
        const adapter = options.create(async () => {
          throw new Error('Invalid JSON response.');
        });
        expectGeneric(await rejection(adapter));
      });
    });
  });
}
