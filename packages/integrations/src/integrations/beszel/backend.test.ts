import { expect, it, vi } from 'vitest';
import type { IntegrationTransport } from '../../backend.js';
import { BeszelError, createBeszelAdapter } from './backend.js';
import { BESZEL_PAGE_SIZE, STALE_AFTER_MS, systemsPath, type Summary } from './contracts.js';
import { createBeszelPresentation } from './frontend.js';
import { createBeszelRegistration } from './registration.js';

const NOW = Date.parse('2026-06-01T12:00:00.000Z');
const secret = 'beszel-test-password';
const identity = 'reader@example.test';
const config = { url: 'https://beszel.example.test', identity, secret };

function pocketBaseTime(ms: number): string {
  return new Date(ms).toISOString().replace('T', ' ');
}

function system(over: Record<string, unknown> = {}) {
  return {
    id: 'aaaaaaaaaaaaaaa',
    name: 'system-a',
    status: 'up',
    updated: pocketBaseTime(NOW - 60_000),
    info: { cpu: 10, mp: 20, dp: 30 },
    ...over,
  };
}

function page(items: unknown[], total = items.length, pageNumber = 1, perPage = BESZEL_PAGE_SIZE) {
  return {
    status: 200,
    body: {
      page: pageNumber,
      perPage,
      totalItems: total,
      totalPages: total === 0 ? 0 : Math.ceil(total / perPage),
      items,
    },
  };
}

function adapter(transport: IntegrationTransport) {
  return createBeszelAdapter(
    transport,
    (code) => new Error(code),
    () => NOW,
  );
}

it('keeps paused, pending and down distinct and marks only an old up system stale', async () => {
  const transport = vi.fn<IntegrationTransport>().mockResolvedValue(
    page([
      system({ updated: pocketBaseTime(NOW - STALE_AFTER_MS) }),
      system({
        id: 'bbbbbbbbbbbbbbb',
        name: 'system-b',
        status: 'up',
        updated: pocketBaseTime(NOW - STALE_AFTER_MS - 1),
      }),
      system({
        id: 'ccccccccccccccc',
        name: 'system-c',
        status: 'paused',
        updated: '2020-01-01 00:00:00.000Z',
      }),
      system({ id: 'ddddddddddddddd', name: 'system-d', status: 'down', info: null }),
      system({ id: 'eeeeeeeeeeeeeee', name: 'system-e', status: 'pending', updated: null }),
      system({ id: 'fffffffffffffff', name: 'system-f', status: 'maintenance' }),
    ]),
  );
  const data = await adapter(transport).collect(config);
  expect(data.counts).toEqual({ up: 1, down: 1, paused: 1, pending: 1, stale: 1, unknown: 1 });
  expect(data.worst.map((item) => [item.name, item.state])).toEqual([
    ['system-d', 'down'],
    ['system-b', 'stale'],
    ['system-f', 'unknown'],
    ['system-e', 'pending'],
  ]);
  expect(data.worst.some((item) => item.state === 'paused' || item.state === 'up')).toBe(false);
  expect(transport.mock.calls[0]?.[0]).toMatchObject({
    origin: 'https://beszel.example.test',
    path: systemsPath(1),
  });
  expect(transport.mock.calls[0]?.[0].path).not.toContain(identity);
  expect(transport.mock.calls[0]?.[0].path).not.toContain('system_stats');
});

it('follows pages until every system is read and ignores addresses in the payload', async () => {
  const transport = vi
    .fn<IntegrationTransport>()
    .mockResolvedValueOnce(
      page(
        [
          system({
            host: 'hub.example.test',
            port: 8090,
            users: ['reader@example.test'],
          }),
        ],
        2,
        1,
        1,
      ),
    )
    .mockResolvedValueOnce(
      page([system({ id: 'bbbbbbbbbbbbbbb', name: 'system-b', status: 'down' })], 2, 2, 1),
    );
  const data = await adapter(transport).collect(config);
  expect(transport.mock.calls.map((call) => call[0].path)).toEqual([
    systemsPath(1),
    systemsPath(2),
  ]);
  expect(data.total).toBe(2);
  expect(JSON.stringify(data)).not.toContain('example.test');
  expect(data.counts.up).toBe(1);
  expect(data.counts.down).toBe(1);
});

it('orders equally severe systems by the highest percentage', async () => {
  const transport = vi.fn<IntegrationTransport>().mockResolvedValue(
    page([
      system({
        name: 'system-b',
        id: 'bbbbbbbbbbbbbbb',
        status: 'down',
        info: { cpu: 10, mp: 10, dp: 10 },
      }),
      system({
        name: 'system-a',
        id: 'aaaaaaaaaaaaaaa',
        status: 'down',
        info: { cpu: 90, mp: 1, dp: 1 },
      }),
    ]),
  );
  const data = await adapter(transport).collect(config);
  expect(data.worst.map((item) => item.name)).toEqual(['system-a', 'system-b']);
});

it('returns an empty summary without a second request', async () => {
  const transport = vi.fn<IntegrationTransport>().mockResolvedValue(page([], 0));
  const data = await adapter(transport).collect(config);
  expect(data).toEqual({
    counts: { up: 0, down: 0, paused: 0, pending: 0, stale: 0, unknown: 0 },
    total: 0,
    attention: 0,
    worst: [],
  });
  expect(transport).toHaveBeenCalledOnce();
});

it('uses a fixed message for auth, rate limit, transport and unreachable responses', async () => {
  const statuses = [401, 403, 429, 500];
  const errors = await Promise.all(
    statuses.map(async (status) => {
      const transport = vi.fn<IntegrationTransport>().mockResolvedValue({
        status,
        body: { message: secret, token: 'should-not-leak' },
        ...(status === 429 ? { retryAfterSeconds: 120 } : {}),
      });
      return adapter(transport)
        .collect(config)
        .catch((error: unknown) => error);
    }),
  );
  expect((errors[0] as BeszelError).kind).toBe('auth');
  expect((errors[1] as BeszelError).kind).toBe('auth');
  expect((errors[2] as BeszelError).kind).toBe('rate-limited');
  expect((errors[2] as BeszelError).retryAfterSeconds).toBe(120);
  expect((errors[3] as BeszelError).kind).toBe('unavailable');
  for (const error of errors) {
    expect((error as Error).message).not.toContain(secret);
    expect((error as Error).message).not.toContain('should-not-leak');
  }
  const thrown = vi.fn<IntegrationTransport>().mockRejectedValue(new Error(`down ${secret}`));
  const failure = await adapter(thrown)
    .collect(config)
    .catch((error: unknown) => error);
  expect((failure as Error).message).toBe('Could not query Beszel.');
  expect(String(failure)).not.toContain(secret);
});

it('does not retry a failed page', async () => {
  const transport = vi.fn<IntegrationTransport>().mockResolvedValue({ status: 500, body: {} });
  await expect(adapter(transport).collect(config)).rejects.toThrow(BeszelError);
  expect(transport).toHaveBeenCalledOnce();
});

describeRegistration();

function describeRegistration() {
  const registration = createBeszelRegistration((code) => new Error(code));

  it('declares the reviewed Bearer login and reads the email from public configuration', () => {
    expect(registration.sessionAuth).toEqual({
      loginPath: '/api/collections/users/auth-with-password',
      body: {
        identity: { source: 'config', key: 'identity' },
        password: { source: 'secret' },
      },
      tokenFrom: { type: 'body', path: ['token'] },
      tokenFormat: 'printable',
      sendAs: { type: 'bearer' },
      defaultValiditySeconds: 3600,
      refreshOnSuccess: true,
    });
    expect(JSON.stringify(registration.sessionAuth)).not.toContain('tokenId');
    const identityFields = registration
      .definition!.fields.filter((field) => field.identity)
      .map((field) => field.key);
    expect(identityFields).toEqual(['identity']);
    const email = registration.definition!.fields.find((field) => field.key === 'identity');
    expect(email).toMatchObject({ kind: 'text', identity: true });
    expect(email?.kind).not.toBe('secret');
    const url = registration.definition!.fields.find((field) => field.key === 'url');
    expect(url).toMatchObject({ httpsOnly: true });
  });

  it('pauses only rejected credentials and rate limits, for at least a minute', () => {
    const delay = registration.retryDelaySeconds!;
    expect(delay(new BeszelError('auth'))).toBe(60);
    expect(delay(new BeszelError('rate-limited'))).toBe(60);
    expect(delay(new BeszelError('rate-limited', 30))).toBe(60);
    expect(delay(new BeszelError('rate-limited', 120))).toBe(120);
    expect(delay(new BeszelError('rate-limited', 86_400))).toBe(15 * 60);
    expect(delay(new BeszelError('unavailable'))).toBeNull();
    expect(delay(new Error('Invalid response from Beszel.'))).toBeNull();
  });

  it('validates the connection before any request and serves the widget from the same read', async () => {
    const transport = vi
      .fn<IntegrationTransport>()
      .mockResolvedValue(page([system({ updated: pocketBaseTime(Date.now() - 60_000) })]));
    const context = {
      publicConfig: { url: config.url, identity: config.identity },
      credentials: { secret: config.secret },
      transport,
    };
    const collect = registration.prepare!(context);
    expect(transport).not.toHaveBeenCalled();
    const data = (await collect()) as Summary;
    expect(data.counts.up).toBe(1);
    const query = registration.prepareWidgetQuery!(context);
    expect(transport).toHaveBeenCalledOnce();
    const widget = (await query('host-summary', {})) as Summary & {
      fetchedAt: number;
      stale: boolean;
    };
    expect(widget.counts).toEqual(data.counts);
    expect(widget.fetchedAt).toEqual(expect.any(Number));
    expect(widget.stale).toBe(false);
    await expect(query('host-summary', { filter: 'status = "up"' })).rejects.toThrow(
      'Invalid Beszel widget query.',
    );
    await expect(query('system_stats', {})).rejects.toThrow('Invalid Beszel widget query.');
    expect(() =>
      registration.prepare!({
        publicConfig: { url: 'http://beszel.example.test', identity },
        credentials: { secret },
        transport,
      }),
    ).toThrow('https-url-required');
    expect(transport).toHaveBeenCalledTimes(2);
  });
}

it('shows counts on the card and never turns paused into up or down', () => {
  const present = createBeszelPresentation((key) => key);
  const stats = present.stats({
    counts: { up: 0, down: 0, paused: 2, pending: 0, stale: 1, unknown: 0 },
    total: 3,
    attention: 1,
    worst: [],
  });
  expect(stats).toEqual([
    { field: 'up', label: 'beszel.up', value: '0' },
    { field: 'down', label: 'beszel.down', value: '0' },
    { field: 'paused', label: 'beszel.paused', value: '2' },
    { field: 'pending', label: 'beszel.pending', value: '0' },
    { field: 'stale', label: 'beszel.stale', value: '1' },
  ]);
  expect(present.stats({ counts: { up: 1 } })).toBeNull();
});
