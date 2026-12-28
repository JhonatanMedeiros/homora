import { describe, expect, it, vi } from 'vitest';
import type { IntegrationTransport } from '../../backend.js';
import { fixture } from '../../../test-support/integration-test-support.js';
import { UnifiCountersOff, UnifiError, createUnifiAdapter } from './backend.js';
import { createUnifiPresentation } from './frontend.js';
import { createUnifiRegistration } from './registration.js';
import { MAX_PAGES, MAX_ROWS, PAGE_LIMIT } from './contracts.js';

const secret = 'unifi-key-SYNTHETIC';
const siteId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const config = { url: 'https://unifi.example.test', siteId, secret };
const apId = '11111111-1111-4111-8111-111111111111';

type Response = { status: number; body?: unknown; retryAfterSeconds?: number } | Error;
type Kind = 'info' | 'sites' | 'devices' | 'clients' | 'sta' | 'device-stat';
const kindOf = (path: string): Kind =>
  path.includes('/stat/sta')
    ? 'sta'
    : path.includes('/stat/device')
      ? 'device-stat'
      : path.includes('/clients')
        ? 'clients'
        : path.includes('/devices')
          ? 'devices'
          : path.includes('/sites')
            ? 'sites'
            : 'info';

const countPage = fixture('unifi/clients.json');
const listPage = fixture('unifi/client-list.json');
const staPage = fixture('unifi/stat-sta.json');
const deviceStatPage = fixture('unifi/stat-device.json');
const base: Record<Kind, Response> = {
  info: { status: 200, body: fixture('unifi/info.json') },
  sites: { status: 200, body: fixture('unifi/sites.json') },
  devices: { status: 200, body: fixture('unifi/devices.json') },
  clients: { status: 200, body: countPage },
  sta: { status: 200, body: staPage },
  'device-stat': { status: 200, body: deviceStatPage },
};

function setup(
  over: Partial<Record<Kind, Response>> | ((path: string) => Response | undefined) = {},
) {
  const calls: string[] = [];
  const transport = vi.fn<IntegrationTransport>(async (request) => {
    calls.push(request.path);
    expect(request.apiKey).toBe(secret);
    const limit = new URL(request.path, config.url).searchParams.get('limit');
    const chosen = typeof over === 'function' ? over(request.path) : over[kindOf(request.path)];
    const kind = kindOf(request.path);
    const fallback =
      kind === 'clients' && limit !== '0' ? { status: 200, body: listPage } : base[kind];
    const response = chosen ?? fallback;
    if (response instanceof Error) throw response;
    return {
      status: response.status,
      body: response.body ?? null,
      ...(response.retryAfterSeconds ? { retryAfterSeconds: response.retryAfterSeconds } : {}),
    };
  });
  return {
    calls,
    transport,
    adapter: createUnifiAdapter(transport, (code) => new Error(code)),
  };
}

const page = (offset: number, limit: number, totalCount: number, data: unknown[]) => ({
  offset,
  limit,
  count: data.length,
  totalCount,
  data,
});
const uuid = (n: number) => `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;
const device = (n: number) => ({
  id: uuid(n),
  name: `Device ${n}`,
  state: 'ONLINE',
  features: ['accessPoint'],
});
const client = (n: number) => ({
  access: { type: 'DEFAULT' },
  id: uuid(n),
  name: `Client ${n}`,
  type: 'WIRED',
  macAddress: '00:00:5e:00:53:30',
  uplinkDeviceId: uuid(1),
});
const station = (index: number) => ({
  mac:
    index === 0
      ? '00:00:5e:00:53:20'
      : `00:00:5e:${(index >> 8).toString(16).padStart(2, '0')}:${(index & 0xff).toString(16).padStart(2, '0')}:00`,
  radio: 'na' as const,
  signal: -61,
  is_wired: false,
});
const context = (transport: IntegrationTransport, internalRead?: boolean) => ({
  publicConfig: { url: config.url, siteId, ...(internalRead ? { internalRead } : {}) },
  credentials: { secret },
  transport,
});

describe('UniFi summary', () => {
  it('keeps no device identity and does not call undocumented paths', async () => {
    const { adapter, calls } = setup();
    const data = await adapter.collect(config);
    expect(JSON.stringify(data)).not.toMatch(/00:00:5e|192\.0\.2|Synthetic|SYNTHETIC/i);
    expect(calls.every((path) => path.startsWith('/proxy/network/integration/'))).toBe(true);
    expect(calls.join(' ')).not.toMatch(/\/stat\/|statistics|hotspot|cmd\/devmgr/);
    expect(calls.some((path) => path.includes('/clients?offset=0&limit=0'))).toBe(true);
  });

  it('treats an empty connected-client list as zero', async () => {
    const { adapter } = setup({
      clients: { status: 200, body: page(0, 0, 0, []) },
    });
    expect((await adapter.collect(config)).clients).toEqual({ total: 0 });
  });

  it('does not count clients when the empty page still returns rows', async () => {
    const { adapter } = setup({
      clients: {
        status: 200,
        body: page(0, 0, 1, [{ id: siteId, name: 'Synthetic phone', type: 'WIRED' }]),
      },
    });
    // count would not match an empty request; a non-empty data array is not-reported either way.
    const data = await adapter.collect(config);
    expect(data.clients).toBeNull();
    expect(data.unavailable.clients).toBe('not-reported');
    expect(JSON.stringify(data)).not.toContain('Synthetic phone');
  });

  it('says the device list is incomplete past the cap and still keeps the client count', async () => {
    const { adapter } = setup((path) => {
      if (kindOf(path) !== 'devices') return undefined;
      const data = Array.from({ length: PAGE_LIMIT }, (_, index) => device(index + 1));
      return { status: 200, body: page(0, PAGE_LIMIT, MAX_ROWS + 1, data) };
    });
    const data = await adapter.collect(config);
    expect(data.devices).toBeNull();
    expect(data.unavailable.devices).toBe('incomplete');
    expect(data.clients).toEqual({ total: 4 });
  });

  it('does not publish a partial device total when the list changes mid-read', async () => {
    const { adapter } = setup((path) => {
      if (kindOf(path) !== 'devices') return undefined;
      const offset = Number(new URL(path, config.url).searchParams.get('offset'));
      const total = offset === 0 ? PAGE_LIMIT + 1 : PAGE_LIMIT + 2;
      const data = Array.from({ length: Math.min(PAGE_LIMIT, total - offset) }, (_, index) =>
        device(offset + index + 1),
      );
      return { status: 200, body: page(offset, PAGE_LIMIT, total, data) };
    });
    const data = await adapter.collect(config);
    expect(data.devices).toBeNull();
    expect(data.unavailable.devices).toBe('failed');
  });

  it('fails the whole read when the site list is complete and the id is absent', async () => {
    const { adapter } = setup({
      sites: {
        status: 200,
        body: page(0, PAGE_LIMIT, 1, [
          {
            id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
            internalReference: 'default',
            name: 'Other',
          },
        ]),
      },
    });
    await expect(adapter.collect(config)).rejects.toThrow('The UniFi site was not found');
  });

  it('does not call a site missing when the unread part of the list might hold it', async () => {
    const { adapter } = setup((path) => {
      if (kindOf(path) !== 'sites') return undefined;
      const offset = Number(new URL(path, config.url).searchParams.get('offset'));
      const data = Array.from({ length: PAGE_LIMIT }, (_, index) => ({
        id: uuid(offset + index + 1),
        internalReference: 'default',
        name: 'Other',
      }));
      return { status: 200, body: page(offset, PAGE_LIMIT, MAX_ROWS + 1, data) };
    });
    await expect(adapter.collect(config)).rejects.toThrow('Could not query UniFi.');
  });

  it('rejects a duplicate site id instead of trusting the list', async () => {
    const row = {
      id: siteId,
      internalReference: 'default',
      name: 'Synthetic site',
    };
    const { adapter } = setup({
      sites: { status: 200, body: page(0, PAGE_LIMIT, 2, [row, row]) },
    });
    await expect(adapter.collect(config)).rejects.toThrow('Could not query UniFi.');
  });

  it('hides a version that repeats the API key', async () => {
    const { adapter } = setup({ info: { status: 200, body: { applicationVersion: secret } } });
    expect((await adapter.collect(config)).applicationVersion).toBeNull();
  });
});

describe('UniFi clients', () => {
  it('keeps VPN and Teleport unknown and does not invent signal or bytes', async () => {
    const { adapter } = setup();
    const reading = await adapter.collectClients(config);
    const byName = (name: string | null) => reading.clients.find((item) => item.hostname === name);
    const phone = byName('Synthetic phone')!;
    expect(phone).toMatchObject({
      linkType: 'wifi',
      mac: '00:00:5e:00:53:20',
      address: '192.0.2.20',
      band: null,
      signalDbm: null,
      signalPercent: null,
      accessPoint: { id: apId, name: 'Synthetic AP' },
    });
    expect(phone.traffic).toBeUndefined();
    expect(byName(null)).toMatchObject({
      linkType: 'wired',
      mac: '00:00:5e:00:53:21',
      address: null,
      accessPoint: null,
    });
    expect(byName('Synthetic vpn')).toMatchObject({
      linkType: 'unknown',
      mac: null,
      accessPoint: null,
    });
    expect(byName('Synthetic teleport')).toMatchObject({
      linkType: 'unknown',
      mac: null,
      accessPoint: null,
      address: '192.0.2.23',
    });
    expect(reading.gaps).toEqual([]);
    expect(reading.accessPoints?.map((point) => point.name).sort()).toEqual([
      'Synthetic AP',
      'Synthetic gateway',
    ]);
  });

  it('notes a client list longer than the cap without dropping the pages it read', async () => {
    const { adapter } = setup((path) => {
      if (kindOf(path) !== 'clients') return undefined;
      const offset = Number(new URL(path, config.url).searchParams.get('offset'));
      const limit = Number(new URL(path, config.url).searchParams.get('limit'));
      if (limit === 0) return { status: 200, body: countPage };
      const data = Array.from({ length: Math.min(PAGE_LIMIT, MAX_ROWS + 1 - offset) }, (_, index) =>
        client(offset + index + 1),
      );
      return { status: 200, body: page(offset, PAGE_LIMIT, MAX_ROWS + 1, data) };
    });
    const reading = await adapter.collectClients(config);
    expect(reading.clients).toHaveLength(MAX_ROWS);
    expect(reading.gaps).toContain('truncated');
    expect(reading.gaps).not.toContain('list-changed');
  });

  it('keeps the first page when a later page fails', async () => {
    const { adapter } = setup((path) => {
      if (kindOf(path) !== 'clients') return undefined;
      const offset = Number(new URL(path, config.url).searchParams.get('offset'));
      if (offset === 0) {
        const data = Array.from({ length: PAGE_LIMIT }, (_, index) => client(index + 1));
        return { status: 200, body: page(0, PAGE_LIMIT, PAGE_LIMIT + 1, data) };
      }
      return { status: 500, body: { message: secret } };
    });
    const reading = await adapter.collectClients(config);
    expect(reading.clients).toHaveLength(PAGE_LIMIT);
    expect(reading.gaps).toContain('page-failed');
  });

  it('fails the client read when the first page fails', async () => {
    const { adapter } = setup({ clients: { status: 500, body: { message: secret } } });
    await expect(adapter.collectClients(config)).rejects.toThrow('Could not query UniFi.');
  });

  it('marks an unreadable row and a list that changed size', async () => {
    const { adapter } = setup((path) => {
      if (kindOf(path) !== 'clients') return undefined;
      const offset = Number(new URL(path, config.url).searchParams.get('offset'));
      if (offset === 0) {
        const data = Array.from({ length: PAGE_LIMIT }, (_, index) =>
          index === 1 ? { type: 'WIRELESS' } : client(index + 1),
        );
        return { status: 200, body: page(0, PAGE_LIMIT, PAGE_LIMIT + 1, data) };
      }
      const total = PAGE_LIMIT + 2;
      const data = Array.from({ length: total - offset }, (_, index) =>
        client(PAGE_LIMIT + index + 1),
      );
      return { status: 200, body: page(offset, PAGE_LIMIT, total, data) };
    });
    const reading = await adapter.collectClients(config);
    expect(reading.gaps).toEqual(expect.arrayContaining(['unreadable-items', 'list-changed']));
    expect(reading.clients).toHaveLength(PAGE_LIMIT + 1);
  });

  it('only assigns an access point confirmed in the device list, and keeps the gap when devices cannot be read', async () => {
    const switchId = '22222222-2222-4222-8222-222222222222';
    const unknownId = '99999999-9999-4999-8999-999999999999';
    const clientsBody = page(0, PAGE_LIMIT, 3, [
      {
        id: uuid(10),
        name: 'On AP',
        type: 'WIRELESS',
        macAddress: '00:00:5e:00:53:40',
        uplinkDeviceId: apId,
      },
      {
        id: uuid(11),
        name: 'On Switch',
        type: 'WIRELESS',
        macAddress: '00:00:5e:00:53:41',
        uplinkDeviceId: switchId,
      },
      {
        id: uuid(12),
        name: 'On Unknown',
        type: 'WIRELESS',
        macAddress: '00:00:5e:00:53:42',
        uplinkDeviceId: unknownId,
      },
    ]);
    const withList = setup({
      clients: { status: 200, body: clientsBody },
    });
    const confirmed = await withList.adapter.collectClients(config);
    expect(confirmed.clients.find((c) => c.hostname === 'On AP')?.accessPoint).toEqual({
      id: apId,
      name: 'Synthetic AP',
    });
    expect(confirmed.clients.find((c) => c.hostname === 'On Switch')?.accessPoint).toBeNull();
    expect(confirmed.clients.find((c) => c.hostname === 'On Unknown')?.accessPoint).toBeNull();

    const withoutList = setup({
      clients: { status: 200, body: clientsBody },
      devices: { status: 500, body: null },
    });
    const missing = await withoutList.adapter.collectClients(config);
    expect(missing.accessPoints).toBeNull();
    expect(missing.gaps).toContain('access-points-unavailable');
    expect(missing.clients.every((c) => c.accessPoint === null)).toBe(true);
  });
});

const gateway = '33333333-3333-4333-8333-333333333333';
const classic = (paths: readonly string[]) => paths.filter((path) => path.includes('/stat/'));

describe('UniFi internal read', () => {
  it('sends no classic request while the flag is off', async () => {
    const clients = setup();
    const reading = await clients.adapter.collectClients(config, false);
    expect(classic(clients.calls)).toEqual([]);
    expect(reading.gaps).toEqual([]);
    expect(reading.clients.find((item) => item.hostname === 'Synthetic phone')).toMatchObject({
      band: null,
      signalDbm: null,
    });
    const counters = setup();
    await expect(counters.adapter.collectCounters(config, false)).rejects.toBeInstanceOf(
      UnifiCountersOff,
    );
    expect(counters.calls).toEqual([]);
    const summary = setup();
    await summary.adapter.collect(config);
    expect(classic(summary.calls)).toEqual([]);
  });

  it('adds band and signal from stat/sta and leaves bytes unknown', async () => {
    const { adapter, calls } = setup();
    const reading = await adapter.collectClients(config, true);
    expect(classic(calls)).toEqual(['/proxy/network/api/s/default/stat/sta?_limit=200&_start=0']);
    const phone = reading.clients.find((item) => item.hostname === 'Synthetic phone');
    const desktop = reading.clients.find((item) => item.mac === '00:00:5e:00:53:21');
    expect(phone).toMatchObject({
      band: '5',
      signalDbm: -61,
      signalPercent: null,
      linkType: 'wifi',
      mac: '00:00:5e:00:53:20',
    });
    expect(phone?.traffic).toBeUndefined();
    expect(desktop).toMatchObject({ band: null, signalDbm: null, linkType: 'wired' });
    expect(reading.clients.find((item) => item.hostname === 'Synthetic vpn')).toMatchObject({
      mac: null,
      linkType: 'unknown',
      band: null,
    });
    expect(reading.gaps).toEqual([]);
    expect(JSON.stringify(reading)).not.toContain('00:00:5e:00:53:99');
  });

  it('does not keep a station whose MAC is repeated or whose radio is not ng, na or 6e', async () => {
    const sta = {
      meta: { rc: 'ok' },
      data: [
        { mac: '00:00:5e:00:53:20', radio: 'ng', signal: -70, is_wired: false, tx_bytes: 9 },
        { mac: '00:00:5e:00:53:20', radio: '6e', signal: -40, is_wired: false },
        { mac: '00:00:5e:00:53:30', radio: 'ax', signal: 80, rssi: 10, is_wired: false },
      ],
    };
    const { adapter } = setup((path) =>
      path.includes('/stat/sta') ? { status: 200, body: sta } : undefined,
    );
    const reading = await adapter.collectClients(
      {
        ...config,
        // The generated client list is not this fixture; reuse the consented page by calling the
        // real one. The phone is the only official MAC in the duplicate pair.
      },
      true,
    );
    const phone = reading.clients.find((item) => item.hostname === 'Synthetic phone');
    expect(phone).toMatchObject({ band: null, signalDbm: null });
    expect(phone?.traffic).toBeUndefined();
  });

  it('drops every station when a later page fails, and marks a cut list', async () => {
    const full = {
      meta: { rc: 'ok' },
      data: Array.from({ length: PAGE_LIMIT }, (_, index) => station(index)),
    };
    const failed = setup((path) => {
      if (!path.includes('/stat/sta')) return undefined;
      const start = Number(new URL(path, config.url).searchParams.get('_start'));
      if (start === 0) return { status: 200, body: full };
      return { status: 500, body: { meta: { rc: 'error' } } };
    });
    const lost = await failed.adapter.collectClients(config, true);
    expect(lost.clients.find((item) => item.hostname === 'Synthetic phone')).toMatchObject({
      band: null,
      signalDbm: null,
    });
    expect(lost.gaps).toEqual(['measures-unavailable']);

    const cut = setup((path) => {
      if (!path.includes('/stat/sta')) return undefined;
      const start = Number(new URL(path, config.url).searchParams.get('_start'));
      return {
        status: 200,
        body: {
          meta: { rc: 'ok' },
          data: Array.from({ length: PAGE_LIMIT }, (_, index) => station(start + index)),
        },
      };
    });
    const partial = await cut.adapter.collectClients(config, true);
    expect(partial.clients.find((item) => item.hostname === 'Synthetic phone')?.signalDbm).toBe(
      -61,
    );
    expect(partial.gaps).toContain('measures-unavailable');
    expect(cut.calls.filter((path) => path.includes('/stat/sta'))).toHaveLength(MAX_PAGES);
  });

  it('stops and uses the list once when a classic page repeats the previous page', async () => {
    const repeated = {
      meta: { rc: 'ok' },
      data: Array.from({ length: PAGE_LIMIT }, (_, index) => station(index)),
    };
    const sta = setup((path) =>
      path.includes('/stat/sta') ? { status: 200, body: repeated } : undefined,
    );
    const reading = await sta.adapter.collectClients(config, true);
    expect(sta.calls.filter((path) => path.includes('/stat/sta'))).toHaveLength(2);
    expect(reading.gaps).not.toContain('measures-unavailable');
    expect(reading.clients.find((item) => item.hostname === 'Synthetic phone')).toMatchObject({
      band: '5',
      signalDbm: -61,
    });

    const repeatedDevices = {
      meta: { rc: 'ok' },
      data: [
        { mac: '00:00:5e:00:53:12', uptime: 3600, wan1: { rx_bytes: 1000, tx_bytes: 2000 } },
        ...Array.from({ length: PAGE_LIMIT - 1 }, (_, index) => ({
          mac: `00:00:5e:01:${(index >> 8).toString(16).padStart(2, '0')}:${(index & 0xff).toString(16).padStart(2, '0')}`,
          uptime: 3600,
        })),
      ],
    };
    const dev = setup((path) =>
      path.includes('/stat/device') ? { status: 200, body: repeatedDevices } : undefined,
    );
    const counters = await dev.adapter.collectCounters(config, true);
    expect(dev.calls.filter((path) => path.includes('/stat/device'))).toHaveLength(2);
    expect(counters.interfaces).toEqual([
      { name: 'wan1', device: `${gateway}:wan1`, upSeconds: null, rxBytes: 1000, txBytes: 2000 },
    ]);
  });

  it('keeps the official clients when stat/sta is refused, redirected or not JSON', async () => {
    const registration = createUnifiRegistration((code) => new Error(code));
    for (const sta of [
      { status: 401, body: { message: secret } },
      { status: 403, body: { message: secret } },
      { status: 302, body: '<html>' },
      { status: 200, body: '<html>sign in</html>' },
      { status: 200, body: { meta: { rc: 'ok' }, data: {} } },
      new Error('HTTP 302 redirect not allowed.'),
    ]) {
      const { adapter } = setup({ sta });
      const reading = await adapter.collectClients(config, true);
      expect(reading.gaps).toEqual(['measures-unavailable']);
      expect(reading.clients).toHaveLength(4);
      expect(reading.clients.find((item) => item.hostname === 'Synthetic phone')).toMatchObject({
        band: null,
        signalDbm: null,
      });
      expect(registration.retryDelaySeconds?.(reading)).toBeNull();
    }
    const { adapter } = setup({ sta: { status: 401, body: { message: secret } } });
    expect((await adapter.collect(config)).clients).toEqual({ total: 4 });
  });

  it('reads each WAN once and does not add ports or the uplink', async () => {
    const { adapter, calls } = setup();
    const sample = await adapter.collectCounters(config, true);
    expect(sample).toEqual({
      uptimeSeconds: 3600,
      interfaces: [
        { name: 'wan1', device: `${gateway}:wan1`, upSeconds: null, rxBytes: 1000, txBytes: 2000 },
        { name: 'wan2', device: `${gateway}:wan2`, upSeconds: null, rxBytes: 0, txBytes: 40 },
      ],
    });
    expect(JSON.stringify(sample)).not.toMatch(/00:00:5e|9000|8000/);
    expect(classic(calls)).toEqual([
      '/proxy/network/api/s/default/stat/device?_limit=200&_start=0',
    ]);
    expect(calls.some((path) => path.includes('/stat/sta'))).toBe(false);
  });

  it('leaves uptime unknown when two gateways contribute, and skips a WAN with no device id', async () => {
    const body = {
      meta: { rc: 'ok' },
      data: [
        { mac: '00:00:5e:00:53:12', uptime: 10, wan1: { rx_bytes: 5, tx_bytes: 6 } },
        { mac: '00:00:5e:00:53:10', uptime: 99, wan1: { rx_bytes: 7, tx_bytes: 8 } },
        { mac: '00:00:5e:00:53:99', uptime: 4, wan1: { rx_bytes: 1, tx_bytes: 1 } },
      ],
    };
    const { adapter } = setup({ 'device-stat': { status: 200, body } });
    const sample = await adapter.collectCounters(config, true);
    expect(sample.uptimeSeconds).toBeNull();
    expect(sample.interfaces).toEqual([
      { name: 'wan1', device: `${gateway}:wan1`, upSeconds: null, rxBytes: 5, txBytes: 6 },
      {
        name: 'wan1',
        device: '11111111-1111-4111-8111-111111111111:wan1',
        upSeconds: null,
        rxBytes: 7,
        txBytes: 8,
      },
    ]);
  });

  it('treats an empty classic device list as no counters, not a failed read', async () => {
    const empty = { offset: 0, limit: 200, count: 0, totalCount: 0, data: [] as unknown[] };
    const { adapter, calls } = setup({
      devices: { status: 200, body: empty },
      'device-stat': { status: 200, body: { meta: { rc: 'ok' }, data: [] } },
    });
    await expect(adapter.collectCounters(config, true)).resolves.toEqual({
      uptimeSeconds: null,
      interfaces: [],
    });
    expect(classic(calls)).toEqual([
      '/proxy/network/api/s/default/stat/device?_limit=200&_start=0',
    ]);
  });

  it('does not turn devices without WAN counters into an empty success', async () => {
    const { adapter } = setup({
      'device-stat': {
        status: 200,
        body: { meta: { rc: 'ok' }, data: [{ mac: '00:00:5e:00:53:10', uptime: 4 }] },
      },
    });
    await expect(adapter.collectCounters(config, true)).rejects.toMatchObject({
      kind: 'unavailable',
    });
  });

  it('does not treat a classic refusal as a rejected key or a pause', async () => {
    const registration = createUnifiRegistration((code) => new Error(code));
    const refused = setup({ 'device-stat': { status: 401, body: { message: secret } } });
    await expect(refused.adapter.collectCounters(config, true)).rejects.toMatchObject({
      kind: 'unavailable',
      networkFailure: 'unavailable',
    });
    expect(registration.retryDelaySeconds?.(new UnifiError('unavailable'))).toBeNull();
    expect(registration.retryDelaySeconds?.(new UnifiCountersOff())).toBeNull();
    const html = setup({ 'device-stat': { status: 200, body: null } });
    await expect(html.adapter.collectCounters(config, true)).rejects.toMatchObject({
      networkFailure: 'unavailable',
    });
    const summary = setup({ 'device-stat': { status: 403, body: '<html>' } });
    expect((await summary.adapter.collect(summary.adapter.validate(config))).clients).toEqual({
      total: 4,
    });
    expect(classic(summary.calls)).toEqual([]);
  });

  it('reads the flag from public config and sends only stat/device for counters', async () => {
    const registration = createUnifiRegistration((code) => new Error(code));
    const off = setup();
    await expect(
      registration.prepareNetworkCounters?.(context(off.transport))(),
    ).rejects.toBeInstanceOf(UnifiCountersOff);
    expect(off.calls).toEqual([]);
    const text = setup();
    await expect(
      registration.prepareNetworkCounters?.(context(text.transport, 'yes' as unknown as boolean))(),
    ).rejects.toBeInstanceOf(UnifiCountersOff);
    const on = setup();
    const sample = await registration.prepareNetworkCounters?.(context(on.transport, true))();
    expect(sample?.interfaces).toHaveLength(2);
    expect(classic(on.calls)).toEqual([
      '/proxy/network/api/s/default/stat/device?_limit=200&_start=0',
    ]);
    const clients = setup();
    const reading = await registration.prepareNetworkClients?.(context(clients.transport, true))();
    expect(reading?.clients.find((item) => item.hostname === 'Synthetic phone')?.band).toBe('5');
    expect(classic(clients.calls)).toEqual([
      '/proxy/network/api/s/default/stat/sta?_limit=200&_start=0',
    ]);
  });
});

describe('UniFi failures', () => {
  it('uses fixed messages and the documented retry delays', () => {
    const registration = createUnifiRegistration((code) => new Error(code));
    const retryDelaySeconds = registration.retryDelaySeconds;
    if (!retryDelaySeconds) throw new Error('UniFi registration has no retry delay.');
    expect(retryDelaySeconds(new UnifiError('auth'))).toBe(60);
    expect(retryDelaySeconds(new UnifiError('rate-limited', 15))).toBe(15);
    expect(retryDelaySeconds(new UnifiError('rate-limited'))).toBe(60);
    expect(retryDelaySeconds(new Error(secret))).toBeNull();
    expect(new UnifiError('auth').message).not.toContain(secret);
    expect(new UnifiError('certificate').networkFailure).toBe('certificate');
    expect(new UnifiError('incomplete').networkFailure).toBe('unavailable');
  });

  it('does not forward a transport error or a certificate code', async () => {
    const leaked = setup({ sites: new Error(`failed ${secret}`) });
    await expect(leaked.adapter.collect(config)).rejects.toThrow('Could not query UniFi.');
    const infoOnly = setup({ info: new Error(`failed ${secret}`) });
    const data = await infoOnly.adapter.collect(config);
    expect(data.applicationVersion).toBeNull();
    expect(JSON.stringify(data)).not.toContain(secret);
    const certificate = setup({
      info: Object.assign(new Error('socket'), { code: 'DEPTH_ZERO_SELF_SIGNED_CERT' }),
    });
    await expect(certificate.adapter.collect(config)).rejects.toThrow(/certificate/i);
  });
});

describe('UniFi presentation', () => {
  it('names the measures the official API does not report', async () => {
    const view = createUnifiPresentation((key) => key);
    const data = await setup().adapter.collect(config);
    const stats = view.stats({ ...data, mac: '00:00:5e:00:53:10', name: 'Synthetic phone' });
    expect(stats).toContainEqual({
      field: 'notice',
      label: 'unifi.notReported',
      value: 'unifi.notReportedValue',
    });
    expect(JSON.stringify(stats)).not.toMatch(/00:00:5e|Synthetic phone/);
    expect(view.stats({ clients: { total: 1e20 } })).toBeNull();
    expect(view.placeholderCount).toBe(7);
  });
});
