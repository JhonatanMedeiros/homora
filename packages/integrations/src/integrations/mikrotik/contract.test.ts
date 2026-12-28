/**
 * MikroTik adapter contract over a mocked GET transport. The default fixtures are hand-written
 * from the RouterOS 7.26 manual. One case parses a sanitized CHR 7.25.3 recording. The same
 * classes of answer as the other code adapters
 * are covered here: input, the calls made, secrets, refusals, shapes, size, transport errors
 * and bounded output.
 */
import { describe, expect, it } from 'vitest';
import { fixture, long, urlCases } from '../../../test-support/integration-test-support.js';
import type { IntegrationTransport } from '../../backend.js';
import { compareNetworkCounters } from '../../network-counters.js';
import { MikroTikError, createMikroTikAdapter, type MikroTikConfig } from './backend.js';
import {
  parseBand,
  parseBytes,
  parseDuration,
  parseInterfaceCounters,
  parseInterfaceSummary,
  parseLeases,
  parseResource,
  parseSignal,
  parseStations,
  parseSummary,
} from './contracts.js';
import { createMikroTikPresentation } from './frontend.js';
import { en } from './messages.en.js';
import { ptBR } from './messages.pt-br.js';
import { createMikroTikRegistration } from './registration.js';

const validConfig: MikroTikConfig = {
  url: 'https://router.example.test',
  username: 'homora',
  secret: 'password-SYNTHETIC',
};

const FORBIDDEN =
  /ssid|dhcp-hostname|eap-identity|eap-username|tx-rate|rx-rate|reconfigure-key|caps-man/i;

function defaults(menu: string): { status: number; body: unknown } {
  if (menu === 'system/resource') return { status: 200, body: fixture('mikrotik/resource.json') };
  if (menu === 'interface') return { status: 200, body: fixture('mikrotik/interfaces.json') };
  if (menu === 'interface/wifi/registration-table')
    return { status: 200, body: fixture('mikrotik/wifi-registration.json') };
  if (menu === 'interface/wireless/registration-table')
    return { status: 200, body: fixture('mikrotik/wireless-registration.json') };
  if (menu === 'ip/dhcp-server/lease')
    return { status: 200, body: fixture('mikrotik/dhcp-leases.json') };
  return { status: 404, body: null };
}

function setup(
  over: (menu: string) => { status: number; body: unknown } | Error | undefined = () => undefined,
) {
  const calls: Parameters<IntegrationTransport>[0][] = [];
  const transport: IntegrationTransport = async (request) => {
    calls.push(request);
    const menu = new URL(request.path, request.origin).pathname.replace(/^\/rest\//, '');
    const answer = over(menu) ?? defaults(menu);
    if (answer instanceof Error) throw answer;
    return answer;
  };
  return { adapter: createMikroTikAdapter(transport, (code) => new Error(code)), calls };
}

const asked = (path: string) => new URL(path, validConfig.url).searchParams.get('.proplist');
const menus = (paths: readonly { path: string }[]) =>
  paths.map((call) => new URL(call.path, validConfig.url).pathname.replace(/^\/rest\//, ''));

function expectReads(calls: Parameters<IntegrationTransport>[0][]) {
  const token = Buffer.from(`${validConfig.username}:${validConfig.secret}`, 'utf8').toString(
    'base64',
  );
  for (const call of calls) {
    expect(Object.keys(call).sort()).toEqual([
      'accept',
      'authorization',
      'maxBodyBytes',
      'origin',
      'path',
    ]);
    expect(call.origin).toBe(validConfig.url);
    expect(call.accept).toBe('application/json');
    expect(call.authorization).toBe(`Basic ${token}`);
    expect(call.maxBodyBytes).toBe(2_000_000);
    expect(call.path.startsWith('/rest/')).toBe(true);
    expect(asked(call.path)).toEqual(expect.any(String));
    expect(call.path).not.toMatch(FORBIDDEN);
    expect(asked(call.path)).not.toMatch(FORBIDDEN);
  }
}

const summary = {
  version: '7.26',
  uptimeSeconds: 93_600,
  interfaces: [
    { name: 'ether1', up: true, rxBytes: 1_000_000, txBytes: 500_000 },
    { name: 'bridge', up: true, rxBytes: 0, txBytes: 0 },
    { name: 'lo', up: true, rxBytes: 0, txBytes: 0 },
  ],
  notRead: [],
};

describe('requests', () => {
  it.each([
    ...urlCases(['http://router.example.test', 'https://router.example.test/rest']).map(
      ({ label, url }) => ({ label, config: { ...validConfig, url } }),
    ),
    { label: 'empty username', config: { ...validConfig, username: '' } },
    { label: 'username with a colon', config: { ...validConfig, username: 'a:b' } },
    { label: 'username with a space', config: { ...validConfig, username: 'a b' } },
    { label: 'oversized username', config: { ...validConfig, username: 'a'.repeat(65) } },
    { label: 'empty password', config: { ...validConfig, secret: '' } },
    { label: 'password with a newline', config: { ...validConfig, secret: 'a\nb' } },
    { label: 'oversized password', config: { ...validConfig, secret: long } },
    { label: 'null config', config: null },
  ])('rejects $label before any read', async ({ config }) => {
    const { adapter, calls } = setup();
    const refused = /^(?:https-url-required|invalid-(?:config|data|token))$/;
    expect(() => adapter.validate(config as MikroTikConfig)).toThrow(refused);
    await expect(adapter.collect(config as MikroTikConfig)).rejects.toThrow(refused);
    expect(calls).toEqual([]);
  });

  it('reads the summary with GET and a short proplist, and no client menu', async () => {
    const { adapter, calls } = setup();
    expect(await adapter.collect(validConfig)).toEqual(summary);
    expectReads(calls);
    expect(menus(calls)).toEqual(['system/resource', 'interface']);
    expect(calls.map((call) => asked(call.path))).toEqual([
      'version,uptime',
      'name,type,running,disabled,rx-byte,tx-byte',
    ]);
  });

  it('reads counters without the registration table or the leases', async () => {
    const { adapter, calls } = setup();
    expect(await adapter.collectCounters(validConfig)).toEqual({
      uptimeSeconds: 93_600,
      interfaces: [
        { name: 'ether1', device: '*1', upSeconds: null, rxBytes: 1_000_000, txBytes: 500_000 },
        { name: 'bridge', device: '*2', upSeconds: null, rxBytes: 0, txBytes: 0 },
        { name: 'lo', device: '*3', upSeconds: null, rxBytes: 0, txBytes: 0 },
      ],
    });
    expectReads(calls);
    expect(menus(calls)).toEqual(['system/resource', 'interface']);
    expect(asked(calls[1]!.path)).toBe('.id,name,type,rx-byte,tx-byte');
  });

  it('reads wifi, then wireless, then leases', async () => {
    const { adapter, calls } = setup();
    await adapter.collectClients(validConfig);
    expectReads(calls);
    expect(menus(calls)).toEqual([
      'interface/wifi/registration-table',
      'interface/wireless/registration-table',
      'ip/dhcp-server/lease',
    ]);
    expect(asked(calls[0]!.path)).toBe(
      'interface,mac-address,uptime,last-activity,signal,band,bytes,authorized',
    );
    expect(asked(calls[1]!.path)).toBe('interface,mac-address,ap,uptime,signal-strength,bytes');
    expect(asked(calls[2]!.path)).toBe(
      'mac-address,active-mac-address,address,active-address,status,host-name',
    );
  });
});

describe('parsing', () => {
  it('excludes session interfaces and retains Unicode names and outgoing PPPoE', () => {
    // Hand-written rows: RouterOS interface fields, with synthetic names.
    const rows = [
      ...['pppoe-in', 'l2tp-in', 'sstp-in', 'ovpn-in', 'pptp-in', 'ppp-in'].map((type, i) => ({
        '.id': `*${i + 1}`,
        name: `session${i}`,
        type,
        'rx-byte': '5',
        'tx-byte': '5',
      })),
      { '.id': '*A', name: '<person>', type: 'ether', 'rx-byte': '5', 'tx-byte': '5' },
      { '.id': '*B', name: 'ether1 Rede', type: 'ether', 'rx-byte': '5', 'tx-byte': '5' },
      { '.id': '*C', name: 'Conexão', type: 'pppoe-out', 'rx-byte': '5', 'tx-byte': '5' },
      { '.id': '*D', name: 'bad\nname', type: 'ether', 'rx-byte': '5', 'tx-byte': '5' },
      { '.id': '*E', name: 'bad\u2028\u0001name', type: 'ether', 'rx-byte': '5', 'tx-byte': '5' },
      { '.id': '*F', name: 'bad\u2029\u0001name', type: 'ether', 'rx-byte': '5', 'tx-byte': '5' },
    ];
    expect(parseInterfaceSummary(rows).map((row) => row.name)).toEqual(['ether1 Rede', 'Conexão']);
    expect(parseInterfaceCounters(rows).map((row) => row.name)).toEqual(['ether1 Rede', 'Conexão']);
    expect(parseInterfaceSummary(rows.slice(0, 7))).toEqual([]);
    expect(parseInterfaceCounters(rows.slice(0, 7))).toEqual([]);
    expect(
      parseStations(
        [{ interface: 'wifi Á', 'mac-address': '00:00:5e:00:53:10', authorized: 'true' }],
        'wifi',
      ).stations[0]?.interfaceName,
    ).toBe('wifi Á');
  });

  it.each([
    ['1d7h44m20s', 114_260],
    ['1d2h', 93_600],
    ['1d2h1m', 93_660],
    ['40s', 40],
    ['0s', 0],
    ['540ms', 0],
    ['1500ms', 1],
    ['1w', 604_800],
    ['1h2d', null],
    ['100', null],
    ['never', null],
    ['', null],
  ] as const)('reads duration %s as %s', (value, expected) => {
    expect(parseDuration(value)).toBe(expected);
  });

  it.each([
    ['5ghz-ax', '5'],
    ['2ghz-ax', '2.4'],
    ['2.4ghz', '2.4'],
    ['6ghz-be,2ghz-be,5ghz-be', null],
    ['5ghz-ax,5ghz-be', '5'],
    ['5ghz-ax,nope', null],
    [['5ghz-ax'], '5'],
  ] as const)('reads band %j as %s', (value, expected) => {
    expect(parseBand(value)).toBe(expected);
  });

  it.each([
    ['tx:80000,rx:20000', { tx: 80_000, rx: 20_000 }],
    ['rx=20,tx=80', { tx: 80, rx: 20 }],
    ['tx:0/rx:0', { tx: 0, rx: 0 }],
    ['80,20', null],
    [
      { tx: '1', rx: '2' },
      { tx: 1, rx: 2 },
    ],
    [
      { tx: 3, rx: 4 },
      { tx: 3, rx: 4 },
    ],
    [{ tx: 1, rx: 2, extra: 0 }, null],
    [{ tx: -1, rx: 2 }, null],
    [{ tx: 1.5, rx: 2 }, null],
  ] as const)('reads bytes %j', (value, expected) => {
    expect(parseBytes(value)).toEqual(expected);
  });

  it.each([
    ['-47', -47],
    ['0', 0],
    ['-52dBm@6Mbps', -52],
    ['-128', null],
    ['-127', -127],
    ['-129', null],
    ['1', null],
    [{ strength: '-40', rate: '6Mbps' }, -40],
    [{ strength: -40 }, null],
    ['-47.5', null],
  ] as const)('reads signal %j as %s', (value, expected) => {
    expect(parseSignal(value)).toBe(expected);
  });

  it('keeps string values, a measured zero, and one multi-link client with an unknown band', async () => {
    const { adapter } = setup();
    const reading = await adapter.collectClients(validConfig);
    const byMac = new Map(reading.clients.map((client) => [client.mac, client]));
    expect(byMac.get('00:00:5e:00:53:10')).toMatchObject({
      hostname: 'synthetic-handset',
      address: '192.0.2.40',
      online: true,
      band: '5',
      signalDbm: -47,
      traffic: { downloadBytes: 80_000, uploadBytes: 20_000, connectedSeconds: 3600 },
    });
    expect(byMac.get('00:00:5e:00:53:12')).toMatchObject({
      online: true,
      band: null,
      traffic: { downloadBytes: 0, uploadBytes: 0, connectedSeconds: 600 },
    });
    expect(byMac.get('00:00:5e:00:53:14')).toMatchObject({
      online: false,
      signalDbm: 0,
      band: '6',
    });
    expect(byMac.get('00:00:5e:00:53:15')).not.toHaveProperty('traffic');
    expect(byMac.get('00:00:5e:00:53:16')).toMatchObject({
      online: true,
      band: '5',
      traffic: { downloadBytes: 11, uploadBytes: 22 },
    });
    expect(byMac.get('00:00:5e:00:53:20')).toMatchObject({
      online: true,
      band: null,
      signalDbm: -52,
      traffic: { downloadBytes: 100, uploadBytes: 40, connectedSeconds: 300 },
    });
    expect(byMac.has('00:00:5e:00:53:21')).toBe(false);
    expect(reading.clients).toHaveLength(7);
    expect(reading.notObserved).toEqual(['wired']);
  });

  it('treats a numeric signal and an unreadable byte pair as unknown', async () => {
    const { adapter } = setup((menu) =>
      menu === 'interface/wifi/registration-table'
        ? {
            status: 200,
            body: [
              {
                interface: 'wifi1',
                'mac-address': '00:00:5E:00:53:17',
                signal: -47,
                bytes: '80,20',
                authorized: 'true',
              },
            ],
          }
        : undefined,
    );
    const [client] = (await adapter.collectClients(validConfig)).clients;
    expect(client).toMatchObject({ signalDbm: null, online: true });
    expect(client).not.toHaveProperty('traffic');
  });

  it('omits an unsafe counter and does not turn a missing one into zero', async () => {
    const { adapter } = setup((menu) =>
      menu === 'interface'
        ? {
            status: 200,
            body: [
              { '.id': '*1', name: 'ether1', 'rx-byte': '0', 'tx-byte': '5' },
              { '.id': '*2', name: 'ether2', 'rx-byte': '1', 'tx-byte': '9007199254740993' },
              { '.id': '*3', name: 'ether3', 'tx-byte': '5' },
            ],
          }
        : undefined,
    );
    expect(await adapter.collectCounters(validConfig)).toMatchObject({
      interfaces: [{ name: 'ether1', device: '*1', upSeconds: null, rxBytes: 0, txBytes: 5 }],
    });
  });
});

describe('presence', () => {
  it('does not infer an empty radio from unconfirmed interface types', async () => {
    const { adapter } = setup((menu) =>
      menu.endsWith('registration-table') ? { status: 200, body: [] } : undefined,
    );
    expect((await adapter.collectClients(validConfig)).accessPoints).toEqual([]);
  });

  it('does not create a client from a lease, and does not infer a missing authorization', async () => {
    const { adapter } = setup();
    const reading = await adapter.collectClients(validConfig);
    const macs = reading.clients.map((client) => client.mac);
    expect(macs).not.toContain('00:00:5e:00:53:11');
    expect(JSON.stringify(reading)).not.toMatch(/synthetic-desktop|synthetic-other|from-the-radio/);
    const unknown = reading.clients.find((client) => client.mac === '00:00:5e:00:53:13');
    expect(unknown).toMatchObject({ online: false, hostname: null, address: null });
    expect(reading.gaps).toContain('presence-unknown');
  });
});

describe('gaps', () => {
  it('reports a missing wifi menu as unsupported and does not ask for leases', async () => {
    const { adapter, calls } = setup((menu) =>
      menu.endsWith('registration-table')
        ? { status: 400, body: { detail: 'Session closed' } }
        : undefined,
    );
    await expect(adapter.collectClients(validConfig)).rejects.toMatchObject({
      kind: 'unsupported',
      networkFailure: 'unsupported',
    });
    expect(menus(calls)).toEqual([
      'interface/wifi/registration-table',
      'interface/wireless/registration-table',
    ]);
  });

  it('reads wireless when wifi is absent, including an empty table', async () => {
    const empty = setup((menu) =>
      menu === 'interface/wifi/registration-table'
        ? { status: 404, body: null }
        : menu === 'interface/wireless/registration-table'
          ? { status: 200, body: [] }
          : undefined,
    );
    const none = await empty.adapter.collectClients(validConfig);
    expect(none.clients).toEqual([]);
    expect(none.notObserved).toEqual(['wired']);
    expect(menus(empty.calls)).toEqual([
      'interface/wifi/registration-table',
      'interface/wireless/registration-table',
      'ip/dhcp-server/lease',
    ]);

    const { adapter, calls } = setup((menu) =>
      menu === 'interface/wifi/registration-table' ? { status: 400, body: null } : undefined,
    );
    const reading = await adapter.collectClients(validConfig);
    expect(reading.clients).toEqual([
      expect.objectContaining({
        mac: '00:00:5e:00:53:20',
        online: true,
        band: null,
        signalDbm: -52,
        traffic: { downloadBytes: 100, uploadBytes: 40, connectedSeconds: 300 },
      }),
    ]);
    expect(reading.gaps).toEqual(['unreadable-items']);
    expect(menus(calls)).not.toContain('interface/wifi/registration-table'.repeat(2));
    expect(calls.filter((call) => call.path.includes('wifi/registration-table'))).toHaveLength(1);
  });

  it('reads wireless when wifi answers with an empty list', async () => {
    const present = setup((menu) =>
      menu === 'interface/wifi/registration-table' ? { status: 200, body: [] } : undefined,
    );
    const reading = await present.adapter.collectClients(validConfig);
    expect(reading.clients).toEqual([
      expect.objectContaining({ mac: '00:00:5e:00:53:20', online: true, band: null }),
    ]);
    expect(reading.gaps).toEqual(['unreadable-items']);
    expect(menus(present.calls)).toEqual([
      'interface/wifi/registration-table',
      'interface/wireless/registration-table',
      'ip/dhcp-server/lease',
    ]);

    const absent = setup((menu) => {
      if (menu === 'interface/wifi/registration-table') return { status: 200, body: [] };
      if (menu === 'interface/wireless/registration-table') return { status: 404, body: null };
      return undefined;
    });
    expect(await absent.adapter.collectClients(validConfig)).toMatchObject({
      clients: [],
      gaps: [],
      notObserved: ['wired'],
    });
    expect(menus(absent.calls)).toEqual([
      'interface/wifi/registration-table',
      'interface/wireless/registration-table',
      'ip/dhcp-server/lease',
    ]);

    const broken = setup((menu) => {
      if (menu === 'interface/wifi/registration-table') return { status: 200, body: [] };
      if (menu === 'interface/wireless/registration-table') return { status: 503, body: null };
      return undefined;
    });
    await expect(broken.adapter.collectClients(validConfig)).rejects.toMatchObject({
      kind: 'unavailable',
      networkFailure: 'unavailable',
    });
    expect(menus(broken.calls)).toEqual([
      'interface/wifi/registration-table',
      'interface/wireless/registration-table',
    ]);
  });

  it('keeps both tables and does not list the same MAC twice', async () => {
    const shared = {
      interface: 'wifi1',
      'mac-address': '00:00:5E:00:53:30',
      uptime: '1m',
      bytes: 'tx:5,rx:6',
    };
    const { adapter, calls } = setup((menu) => {
      if (menu === 'interface/wifi/registration-table')
        return {
          status: 200,
          body: [{ ...shared, signal: '-40', band: '5ghz-ax', authorized: 'false' }],
        };
      if (menu === 'interface/wireless/registration-table')
        return {
          status: 200,
          body: [
            { ...shared, interface: 'wlan1', ap: 'false', 'signal-strength': '-52dBm@6Mbps' },
            {
              interface: 'wlan1',
              'mac-address': '00:00:5E:00:53:31',
              ap: 'false',
              'signal-strength': '-60dBm',
              uptime: '2m',
              bytes: 'tx:7,rx:8',
            },
          ],
        };
      return undefined;
    });
    const reading = await adapter.collectClients(validConfig);
    expect(reading.clients).toEqual([
      expect.objectContaining({
        mac: '00:00:5e:00:53:30',
        online: false,
        band: '5',
        signalDbm: -40,
      }),
      expect.objectContaining({ mac: '00:00:5e:00:53:31', online: true, band: null }),
    ]);
    expect(reading.gaps).toEqual([]);
    expect(menus(calls)).toContain('interface/wireless/registration-table');
  });

  it('keeps stations when the lease menu is absent, and fails closed when the lease read is refused', async () => {
    const absent = setup((menu) =>
      menu === 'ip/dhcp-server/lease' ? { status: 404, body: null } : undefined,
    );
    expect((await absent.adapter.collectClients(validConfig)).gaps).toContain('leases-unavailable');
    const refused = setup((menu) =>
      menu === 'ip/dhcp-server/lease' ? { status: 401, body: null } : undefined,
    );
    await expect(refused.adapter.collectClients(validConfig)).rejects.toMatchObject({
      kind: 'auth',
    });
  });
});

describe('CHR 7.25.3 recording', () => {
  it('parses the sanitized virtual router answers', () => {
    expect(parseResource(fixture('mikrotik/recorded-resource.json'))).toEqual({
      version: '7.25.3',
      uptimeSeconds: 265,
    });
    expect(parseResource(fixture('mikrotik/recorded-resource-proplist.json'))).toEqual({
      version: '7.25.3',
      uptimeSeconds: 265,
    });
    expect(parseInterfaceSummary(fixture('mikrotik/recorded-interfaces.json'))).toEqual([
      { name: 'ether1', up: true, rxBytes: 28408, txBytes: 32997 },
      { name: 'ether2', up: true, rxBytes: 420, txBytes: 7424 },
      { name: 'lo', up: true, rxBytes: 0, txBytes: 0 },
    ]);
    expect(parseInterfaceCounters(fixture('mikrotik/recorded-interface-counters.json'))).toEqual([
      { name: 'ether1', device: '*2', upSeconds: null, rxBytes: 28408, txBytes: 32997 },
      { name: 'ether2', device: '*3', upSeconds: null, rxBytes: 420, txBytes: 7424 },
      { name: 'lo', device: '*1', upSeconds: null, rxBytes: 0, txBytes: 0 },
    ]);
    expect(
      parseLeases(fixture('mikrotik/recorded-dhcp-lease.json')).get('00:00:5e:00:53:21'),
    ).toEqual({ hostname: 'synthetic-handset', address: '192.0.2.50' });
    expect(parseStations(fixture('mikrotik/recorded-wifi-empty.json'), 'wifi')).toEqual({
      stations: [],
      unreadable: 0,
      truncated: false,
    });
  });
});

async function compared(next: { uptime: string; rx: string; id?: string }) {
  let second = false;
  const { adapter } = setup((menu) => {
    if (menu === 'system/resource')
      return { status: 200, body: { uptime: second ? next.uptime : '1d2h' } };
    if (menu === 'interface')
      return {
        status: 200,
        body: [
          {
            '.id': second ? (next.id ?? '*1') : '*1',
            name: 'ether1',
            'rx-byte': second ? next.rx : '1000000',
            'tx-byte': '500000',
          },
        ],
      };
    return undefined;
  });
  const before = await adapter.collectCounters(validConfig);
  second = true;
  const after = await adapter.collectCounters(validConfig);
  return compareNetworkCounters(
    { ...before, observedAt: 1_000_000 },
    { ...after, observedAt: 1_060_000 },
    120_000,
  );
}

describe('counters', () => {
  it('counts bytes when the same interface stays up', async () => {
    expect(await compared({ uptime: '1d2h1m', rx: '1060000' })).toEqual([
      {
        device: '*1',
        names: ['ether1'],
        status: 'ok',
        rxBytes: 60_000,
        txBytes: 0,
        windowMs: 60_000,
      },
    ]);
  });

  it.each([
    ['restarted', { uptime: '40s', rx: '2000' }],
    ['reset', { uptime: '1d2h1m', rx: '100' }],
    ['device-changed', { uptime: '1d2h1m', rx: '1060000', id: '*9' }],
  ] as const)('produces no traffic when the sample is %s', async (status, next) => {
    const device = 'id' in next ? next.id : '*1';
    expect(await compared(next)).toEqual([{ device, names: ['ether1'], status }]);
  });
});

describe('failures', () => {
  it.each([
    [401, 'auth', 'auth'],
    [500, 'refused', 'refused'],
    [403, 'unavailable', 'unavailable'],
  ] as const)(
    'fails closed on HTTP %i without reading another menu',
    async (status, kind, failure) => {
      for (const read of ['collect', 'collectClients', 'collectCounters'] as const) {
        const { adapter, calls } = setup(() => ({
          status,
          body: { detail: 'password-SYNTHETIC not enough permissions (9)' },
        }));
        const error = await adapter[read](validConfig).then(
          () => null,
          (value: unknown) => value,
        );
        expect(error).toMatchObject({ kind, networkFailure: failure });
        expect((error as Error).message).not.toMatch(/SYNTHETIC|permissions/);
        expect(calls).toHaveLength(1);
      }
    },
  );

  it.each([
    [
      Object.assign(new Error('Connection failed.'), { code: 'DEPTH_ZERO_SELF_SIGNED_CERT' }),
      'certificate',
      'unknown-ca',
      'certificate',
    ],
    [
      Object.assign(new Error('Connection failed.'), { code: 'UNABLE_TO_GET_ISSUER_CERT_LOCALLY' }),
      'certificate',
      'unknown-ca',
      'certificate',
    ],
    [
      Object.assign(new Error('Connection failed.'), { code: 'ERR_TLS_CERT_ALTNAME_INVALID' }),
      'certificate',
      'name-mismatch',
      'certificate',
    ],
    [new Error('Timeout exceeded.'), 'timeout', undefined, 'unavailable'],
    [new Error('DNS resolution timed out.'), 'timeout', undefined, 'unavailable'],
    [new Error('Response exceeded limit.'), 'oversized', undefined, 'unavailable'],
    [new Error('Resposta JSON inválida.'), 'unavailable', undefined, 'unavailable'],
    [new Error('REMOTE-BODY-MARKER password-SYNTHETIC'), 'unavailable', undefined, 'unavailable'],
  ] as const)(
    'fails closed on a transport error (%#)',
    async (thrown, kind, certificate, failure) => {
      const { adapter } = setup(() => thrown);
      const error = await adapter.collect(validConfig).then(
        () => null,
        (value: unknown) => value,
      );
      expect(error).toBeInstanceOf(MikroTikError);
      expect(error).toMatchObject({
        kind,
        networkFailure: failure,
        ...(certificate ? { certificate } : {}),
      });
      expect((error as Error).message).not.toMatch(/REMOTE-BODY-MARKER|SYNTHETIC/);
    },
  );

  it('names an unread summary section and fails when none can be read', async () => {
    const partial = setup((menu) =>
      menu === 'system/resource' ? { status: 400, body: null } : undefined,
    );
    expect(await partial.adapter.collect(validConfig)).toMatchObject({
      version: null,
      uptimeSeconds: null,
      interfaces: summary.interfaces,
      notRead: ['system resource'],
    });
    const gone = setup(() => ({ status: 400, body: null }));
    await expect(gone.adapter.collect(validConfig)).rejects.toMatchObject({ kind: 'unsupported' });
    const broken = setup(() => ({ status: 200, body: 'not-json-shape' }));
    await expect(broken.adapter.collect(validConfig)).rejects.toMatchObject({
      kind: 'unavailable',
    });
  });

  it('does not keep a partial interface list as a counter sample', async () => {
    const { adapter } = setup((menu) =>
      menu === 'interface' ? { status: 400, body: null } : undefined,
    );
    await expect(adapter.collectCounters(validConfig)).rejects.toMatchObject({
      kind: 'unavailable',
    });
    const tooMany = setup((menu) =>
      menu === 'interface'
        ? {
            status: 200,
            body: Array.from({ length: 129 }, (_, index) => ({
              '.id': `*${index + 1}`,
              name: `ether${index}`,
              'rx-byte': '1',
              'tx-byte': '1',
            })),
          }
        : undefined,
    );
    await expect(tooMany.adapter.collectCounters(validConfig)).rejects.toMatchObject({
      kind: 'unavailable',
    });
    expect((await tooMany.adapter.collect(validConfig)).notRead).toEqual(['interface']);
  });

  it('pauses after a rejected login, not after a timeout', () => {
    const { retryDelaySeconds } = createMikroTikRegistration((code) => new Error(code));
    expect(retryDelaySeconds!(new MikroTikError('auth'))).toBe(60);
    expect(retryDelaySeconds!(new MikroTikError('timeout'))).toBeNull();
  });
});

describe('leakage', () => {
  it('keeps client identifiers out of the summary, the counters and the widget', async () => {
    const { adapter } = setup();
    const collected = await adapter.collect(validConfig);
    const counters = await adapter.collectCounters(validConfig);
    const presentation = createMikroTikPresentation((key) => key, {
      number: String,
      bytes: (value) => `${value} B`,
    });
    const stats = presentation.stats(collected);
    const hidden = /00:00:5e|192\.0\.2|synthetic-|password-SYNTHETIC|synthetic-net|eap/i;
    expect(JSON.stringify(collected)).not.toMatch(hidden);
    expect(JSON.stringify(counters)).not.toMatch(hidden);
    expect(JSON.stringify(stats)).not.toMatch(hidden);
    expect(presentation.placeholderCount).toBe(4);
    expect(stats).toEqual(
      expect.arrayContaining([
        { field: 'interfacesUp', label: 'mikrotik.interfacesUp', value: '3/3' },
        {
          field: 'interfaces',
          label: 'bridge · mikrotik.receivedSent',
          value: '0\u00A0B / 0\u00A0B',
        },
      ]),
    );
    expect(presentation.stats({ ...summary, mac: '00:00:5e:00:53:10' })).toBeNull();
    expect(presentation.stats({ version: '7.26' })).toBeNull();
    expect(
      parseSummary({
        ...summary,
        interfaces: [
          { name: 'ether1', up: null, rxBytes: null, txBytes: 0, mac: '00:00:5e:00:53:10' },
        ],
      }),
    ).toBeNull();
  });

  it('translates unread sections in English and Brazilian Portuguese', () => {
    const partial = {
      version: null,
      uptimeSeconds: null,
      interfaces: null,
      notRead: ['system resource', 'interface'],
    };
    const pt = createMikroTikPresentation((key) => ptBR[key as keyof typeof ptBR] ?? key, {
      number: String,
      bytes: (value) => `${value} B`,
    });
    const english = createMikroTikPresentation((key) => en[key as keyof typeof en] ?? key, {
      number: String,
      bytes: (value) => `${value} B`,
    });
    expect(pt.stats(partial)).toContainEqual({
      field: 'notice',
      label: ptBR['mikrotik.notRead'],
      value: 'recursos do sistema, interfaces',
    });
    expect(english.stats(partial)).toContainEqual({
      field: 'notice',
      label: en['mikrotik.notRead'],
      value: 'system resource, interfaces',
    });
  });
});
