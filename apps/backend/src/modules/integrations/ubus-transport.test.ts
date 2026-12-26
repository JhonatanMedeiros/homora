/**
 * The ubus transport against a synthetic router over real HTTPS: what can be sent, TLS, where it
 * can go, a removed login, a restarted router and answers that are not what they should be.
 */
import { readFileSync } from 'node:fs';
import tls from 'node:tls';
import { compareNetworkCounters, type UbusReadCall } from '@homora/integrations/backend';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as networkPolicy from '@homora/checks';
import {
  ROUTER_HOST,
  makeRouterCertificate,
  startSyntheticRouter,
} from '../../test-support/synthetic-ubus.js';
import { UBUS_READS, UBUS_SESSION_MAX_MS, createUbusTransport } from './ubus-transport.js';

const PASSWORD = 'password-SYNTHETIC';
const profile = { usernameKey: 'username' };
let certificate: { key: string; cert: string };
beforeAll(() => {
  certificate = makeRouterCertificate();
});

let router: Awaited<ReturnType<typeof startSyntheticRouter>>;
let now: number;
beforeEach(async () => {
  now = 1_000_000;
  router = await startSyntheticRouter(certificate);
  vi.spyOn(networkPolicy, 'authorizeDestination').mockImplementation(router.pinned);
});
afterEach(async () => {
  vi.restoreAllMocks();
  await router.close();
});

const connect = (
  over: { url?: string; ca?: string | null; secret?: string; allowPrivate?: boolean } = {},
) =>
  createUbusTransport(
    {
      url: over.url ?? router.url,
      allowPrivate: over.allowPrivate ?? true,
      username: 'homora',
    },
    {
      secret: over.secret ?? PASSWORD,
      ...(over.ca === null ? {} : { ca: over.ca ?? certificate.cert }),
    },
    profile,
    () => now,
  );
const board: UbusReadCall = { object: 'system', method: 'board' };
const calls = () =>
  router.state.exchanges.map(({ body }) => `${String(body.params[1])} ${String(body.params[2])}`);
const failure = (promise: Promise<unknown>) =>
  promise.then(
    () => null,
    (error: unknown) => error as Error & { code?: string },
  );

describe('what can be sent', () => {
  it('posts each listed read, and only the login before them', async () => {
    const ubus = connect();
    const reads = Object.entries(UBUS_READS).map(([name, spec]) => {
      const [object, method] = name.split(' ');
      return (
        spec.device ? { object, method, device: 'phy0-ap0' } : { object, method }
      ) as UbusReadCall;
    });
    for (const call of reads) expect(await ubus(call)).toMatchObject({ status: 'ok' });
    expect(calls()).toEqual(['session login', ...Object.keys(UBUS_READS)]);
    const [login, first] = router.state.exchanges;
    expect(login).toMatchObject({
      method: 'POST',
      url: '/ubus',
      body: {
        jsonrpc: '2.0',
        method: 'call',
        params: ['0'.repeat(32), 'session', 'login', { username: 'homora', password: PASSWORD }],
      },
    });
    expect(first!.body.params).toEqual([
      expect.stringMatching(/^[0-9a-f]{32}$/),
      'system',
      'board',
      {},
    ]);
    expect(router.state.exchanges.at(-3)!.body.params.slice(1)).toEqual([
      'iwinfo',
      'assoclist',
      { device: 'phy0-ap0' },
    ]);
    for (const exchange of router.state.exchanges) {
      expect(exchange.method).toBe('POST');
      expect(exchange.url).toBe('/ubus');
      expect(exchange.body.method).toBe('call');
      expect(exchange.headers.authorization).toBeUndefined();
      expect(exchange.headers.cookie).toBeUndefined();
    }
  });

  it('lists these reads and no other; a new one has to be added here on purpose', () => {
    expect(Object.keys(UBUS_READS)).toEqual([
      'system board',
      'system info',
      'network.interface dump',
      'network.device status',
      'iwinfo devices',
      'iwinfo info',
      'iwinfo assoclist',
      'luci-rpc getDHCPLeases',
      'luci-rpc getBoardJSON',
    ]);
  });

  it.each([
    ['a login chosen by the caller', { object: 'session', method: 'login' }],
    ['ending a session', { object: 'session', method: 'destroy' }],
    ['running a command', { object: 'file', method: 'exec' }],
    ['writing configuration', { object: 'uci', method: 'set' }],
    ['taking an interface down', { object: 'network.interface', method: 'down' }],
    ['a scan', { object: 'iwinfo', method: 'scan', device: 'phy0-ap0' }],
    ['a restart', { object: 'system', method: 'reboot' }],
    ['a name split elsewhere', { object: 'network', method: 'interface dump' }],
    ['an inherited name', { object: 'constructor', method: 'prototype' }],
    ['extra arguments', { object: 'system', method: 'board', args: { x: 1 } }],
    ['a device where none is taken', { object: 'system', method: 'info', device: 'eth0' }],
    ['no device where one is needed', { object: 'iwinfo', method: 'assoclist' }],
    ['a path as device', { object: 'iwinfo', method: 'info', device: '../../etc' }],
    ['a long device', { object: 'iwinfo', method: 'info', device: 'a'.repeat(16) }],
    ['an object as device', { object: 'iwinfo', method: 'info', device: { mac: 'x' } }],
    ['nothing', null],
  ])('refuses %s without a request', async (_label, call) => {
    await expect(connect()(call as unknown as UbusReadCall)).rejects.toThrow(
      'Integration call not allowed.',
    );
    expect(router.state.exchanges).toEqual([]);
  });

  it('signs in once for reads that start together', async () => {
    const ubus = connect();
    await Promise.all([ubus(board), ubus({ object: 'system', method: 'info' })]);
    expect(router.state.logins).toBe(1);
  });
});

it('documents an access list that grants exactly the reads that can be sent', () => {
  const documents = ['docs/integrations.md', 'docs/pt-BR/user-guide/integrations-and-widgets.md'];
  for (const document of documents) {
    const text = readFileSync(new URL(`../../../../../${document}`, import.meta.url), 'utf8');
    const block = [...text.matchAll(/```json\n([\s\S]*?)```/g)].find(([, json]) =>
      json!.includes('"homora"'),
    );
    const { homora } = JSON.parse(block![1]!) as {
      homora: { read: { ubus: Record<string, string[]> }; write?: unknown };
    };
    expect(Object.keys(homora.read)).toEqual(['ubus']);
    expect(homora.write).toBeUndefined();
    const granted = Object.entries(homora.read.ubus).flatMap(([object, methods]) =>
      methods.map((method) => `${object} ${method}`),
    );
    expect(granted.sort()).toEqual(Object.keys(UBUS_READS).sort());
  }
});

describe('TLS and destination', () => {
  it('refuses a certificate it was not given, and one for another name', async () => {
    expect((await failure(connect({ ca: null })(board)))?.code).toBe('DEPTH_ZERO_SELF_SIGNED_CERT');
    const other = makeRouterCertificate('other.example.test');
    await router.close();
    router = await startSyntheticRouter(other);
    vi.mocked(networkPolicy.authorizeDestination).mockImplementation(router.pinned);
    expect((await failure(connect({ ca: other.cert })(board)))?.code).toBe(
      'ERR_TLS_CERT_ALTNAME_INVALID',
    );
    expect(router.state.exchanges).toEqual([]);
  });

  it('trusts the attached CA alone, not the public roots beside it', async () => {
    // The router's certificate joins the default store, standing for one a public CA issued.
    const roots = tls.getCACertificates('default');
    tls.setDefaultCACertificates([...roots, certificate.cert]);
    try {
      expect(await connect({ ca: null })(board)).toMatchObject({ status: 'ok' });
      router.state.exchanges.length = 0;
      const attached = makeRouterCertificate().cert;
      expect((await failure(connect({ ca: attached })(board)))?.code).toBe(
        'DEPTH_ZERO_SELF_SIGNED_CERT',
      );
      expect(router.state.exchanges).toEqual([]);
    } finally {
      tls.setDefaultCACertificates(roots);
    }
  });

  it('never sends the password over plain HTTP', async () => {
    const url = router.url.replace('https:', 'http:');
    await expect(connect({ url })(board)).rejects.toThrow('Credentials require an HTTPS');
    expect(router.state.exchanges).toEqual([]);
  });

  it('keeps the destination policy: no loopback, link-local or unapproved private address', async () => {
    vi.mocked(networkPolicy.authorizeDestination).mockRestore();
    for (const [url, allowPrivate] of [
      ['https://127.0.0.1', true],
      ['https://169.254.169.254', true],
      ['https://[::1]', true],
      ['https://192.168.1.1', false],
    ] as const)
      await expect(connect({ url, allowPrivate })(board)).rejects.toThrow(/destination|private/i);
    expect(router.state.exchanges).toEqual([]);
  });

  it('does not follow a redirect', async () => {
    router.state.broken = { status: 307, headers: { location: 'https://elsewhere.test/ubus' } };
    await expect(connect()(board)).rejects.toThrow('redirect not allowed');
    expect(router.state.exchanges).toHaveLength(1);
    expect(router.state.exchanges[0]!.headers.host).toContain(ROUTER_HOST);
  });
});

describe('removed access and restarts', () => {
  it('stops reading within the session bound after the password changes', async () => {
    const ubus = connect();
    await ubus(board);
    router.state.users.set('homora', 'changed');
    // The router keeps the session alive for as long as it is used.
    now += 60_000;
    expect(await ubus(board)).toMatchObject({ status: 'ok' });
    now += UBUS_SESSION_MAX_MS;
    await expect(ubus(board)).rejects.toThrow('Integration authentication failed.');
    expect(router.state.logins).toBe(2);
  });

  it('signs in again when the router restarts, once', async () => {
    const ubus = connect();
    await ubus(board);
    router.reboot();
    now += 60_000;
    expect(await ubus(board)).toMatchObject({ status: 'ok' });
    expect(router.state.logins).toBe(2);
  });

  it('signs in again when the session is lost right after the login', async () => {
    const ubus = connect();
    await ubus(board);
    router.reboot();
    now += 2_000;
    expect(await ubus(board)).toMatchObject({ status: 'ok' });
    expect(router.state.logins).toBe(2);
  });

  it('reports a login removed with the router restarted', async () => {
    const ubus = connect();
    await ubus(board);
    router.state.users.clear();
    router.reboot();
    now += 60_000;
    await expect(ubus(board)).rejects.toThrow('Integration authentication failed.');
  });

  it('reports a call taken out of the access list, without signing in over and over', async () => {
    const ubus = connect();
    await ubus(board);
    router.state.allowed.delete('iwinfo assoclist');
    const assoclist = { object: 'iwinfo', method: 'assoclist', device: 'phy0-ap0' } as const;
    now += 60_000;
    expect(await ubus(assoclist)).toEqual({ status: 'denied' });
    expect(router.state.logins).toBe(2);
    // A new session already refused it: that is the access list, and asks for no other login.
    expect(await ubus(assoclist)).toEqual({ status: 'denied' });
    expect(router.state.logins).toBe(2);
    expect(await ubus(board)).toMatchObject({ status: 'ok' });
  });

  it('still notices a lost session on the reads beside a refused one', async () => {
    const ubus = connect();
    router.state.allowed.delete('system board');
    router.state.allowed.delete('iwinfo devices');
    const devices = { object: 'iwinfo', method: 'devices' } as const;
    const info = { object: 'system', method: 'info' } as const;
    expect(await ubus(board)).toEqual({ status: 'denied' });
    expect(await ubus(devices)).toEqual({ status: 'denied' });
    // One more login for each refused call, and none for asking them again.
    expect(await ubus(board)).toEqual({ status: 'denied' });
    expect(await ubus(devices)).toEqual({ status: 'denied' });
    expect(router.state.logins).toBe(3);
    router.reboot();
    expect(await ubus(board)).toEqual({ status: 'denied' });
    expect(await ubus(info)).toMatchObject({ status: 'ok' });
    expect(router.state.logins).toBe(4);
  });

  it('asks again who was refused once the longest session has passed', async () => {
    const ubus = connect();
    router.state.allowed.delete('system board');
    await ubus(board);
    now += UBUS_SESSION_MAX_MS;
    router.state.allowed.add('system board');
    expect(await ubus(board)).toMatchObject({ status: 'ok' });
  });

  it('gives two samples that compare, and one that shows the restart', async () => {
    const ubus = connect();
    const sample = async () => {
      const [info, interfaces, devices] = await Promise.all([
        ubus({ object: 'system', method: 'info' }),
        ubus({ object: 'network.interface', method: 'dump' }),
        ubus({ object: 'network.device', method: 'status' }),
      ]);
      expect([info.status, interfaces.status, devices.status]).toEqual(['ok', 'ok', 'ok']);
      const data = (result: typeof info) => (result.status === 'ok' ? result.data : null);
      const [wan] = (data(interfaces) as { interface: { uptime: number }[] }).interface;
      const { eth1 } = data(devices) as {
        eth1: { statistics: { rx_bytes: number; tx_bytes: number } };
      };
      return {
        observedAt: now,
        uptimeSeconds: (data(info) as { uptime: number }).uptime,
        interfaces: [
          {
            name: 'wan',
            device: 'eth1',
            upSeconds: wan!.uptime,
            rxBytes: eth1.statistics.rx_bytes,
            txBytes: eth1.statistics.tx_bytes,
          },
        ],
      };
    };
    const first = await sample();
    now += 60_000;
    router.state.data = { ...router.state.data, uptime: 90_060, rx: 1_006_000 };
    const second = await sample();
    expect(compareNetworkCounters(first, second, 120_000)).toEqual([
      expect.objectContaining({ status: 'ok', rxBytes: 6000, txBytes: 0, windowMs: 60_000 }),
    ]);
    router.reboot();
    now += 60_000;
    expect(compareNetworkCounters(second, await sample(), 120_000)).toEqual([
      expect.objectContaining({ status: 'restarted' }),
    ]);
  });
});

const reply = (more: object) => (id: number) => JSON.stringify({ jsonrpc: '2.0', id, ...more });

describe('answers that are not what they should be', () => {
  const session = 'a'.repeat(32);

  it.each([
    ['not JSON', { body: '<html>REMOTE-BODY-MARKER</html>' }],
    ['another protocol', () => '{"result":[0,{}]}'],
    ['another request’s id', reply({ id: 999, result: [0, {}] })],
    ['no result', reply({})],
    ['a result that is not a list', reply({ result: {} })],
    ['a result that is too long', reply({ result: [0, {}, {}] })],
    ['an error without a code', reply({ error: { message: 'REMOTE-BODY-MARKER' } })],
    ['a session of the wrong shape', reply({ result: [0, { ubus_rpc_session: 'x' }] })],
    [
      'the anonymous session',
      reply({ result: [0, { ubus_rpc_session: '0'.repeat(32), expires: 300 }] }),
    ],
    ['a session already over', reply({ result: [0, { ubus_rpc_session: session, expires: 0 }] })],
    ['an HTTP error', { status: 502, body: 'REMOTE-BODY-MARKER' }],
    ['more than the limit', { body: 'x'.repeat(300_000) }],
  ])('fails with fixed words on %s', async (_label, broken) => {
    router.state.broken = broken;
    const error = await failure(connect()(board));
    expect(error).toBeInstanceOf(Error);
    expect(error!.message).not.toMatch(/REMOTE-BODY-MARKER|SYNTHETIC/);
  });

  it('limits each read to its own size', async () => {
    const ubus = connect();
    await ubus(board);
    router.state.broken = reply({ result: [0, { padding: 'x'.repeat(100_000) }] });
    await expect(ubus(board)).rejects.toThrow('Response exceeded limit.');
  });

  it.each([
    [{ result: [3] }, 'absent'],
    [{ result: [4] }, 'absent'],
    [{ result: [6] }, 'denied'],
    [{ result: [9] }, 'failed'],
    [{ error: { code: -32000 } }, 'absent'],
    [{ error: { code: -32003 } }, 'failed'],
  ])('tells a refusal from a missing object (%#)', async (answer, status) => {
    const ubus = connect();
    await ubus(board);
    router.state.broken = (id) => JSON.stringify({ jsonrpc: '2.0', id, ...answer });
    expect(await ubus(board)).toEqual({ status });
  });
});
