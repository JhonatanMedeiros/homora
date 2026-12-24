/** Clients, leases and interface counters, as the host receives them. */
import { describe, expect, it, vi } from 'vitest';
import { fixture } from '../../../test-support/integration-test-support.js';
import type { UbusReadCall, UbusResult, UbusTransport } from '../../ubus.js';
import { createOpenWrtAdapter } from './backend.js';

// Synthetic values only: nothing here identifies a real router, network or client.
const config = {
  url: 'https://router.example.test',
  username: 'homora',
  secret: 'password-SYNTHETIC',
};
const ok = (data: unknown): UbusResult => ({ status: 'ok', data });
const info = (frequency: number, mode = 'Master', ssid = 'Synthetic net') =>
  ok({ mode, ssid, frequency });
const station = (n: number, more: Record<string, unknown> = {}) => ({
  mac: `00:00:5E:00:53:${n.toString(16).padStart(2, '0')}`,
  signal: -50,
  inactive: 10,
  authorized: true,
  ...more,
});
const base: Record<string, UbusResult> = {
  'iwinfo devices': ok(fixture('openwrt/iwinfo-devices.json')),
  'iwinfo info phy0-ap0': info(2437),
  'iwinfo info phy1-ap0': info(5180),
  'iwinfo assoclist phy0-ap0': ok({ results: [] }),
  'iwinfo assoclist phy1-ap0': ok(fixture('openwrt/iwinfo-assoclist.json')),
  'luci-rpc getDHCPLeases': ok(fixture('openwrt/dhcp-leases.json')),
  'system info': ok(fixture('openwrt/system-info.json')),
  'network.interface dump': ok(fixture('openwrt/interface-dump.json')),
  'network.device status': ok(fixture('openwrt/device-status.json')),
};
const nameOf = (call: UbusReadCall) =>
  [call.object, call.method, 'device' in call ? call.device : ''].join(' ').trim();

function setup(over: Record<string, UbusResult> = {}) {
  const calls: string[] = [];
  const ubus = vi.fn<UbusTransport>(async (call) => {
    calls.push(nameOf(call));
    return over[nameOf(call)] ?? base[nameOf(call)] ?? { status: 'absent' };
  });
  return { adapter: createOpenWrtAdapter(ubus, (code) => new Error(code)), calls };
}

/** An associated station as iwinfo lists it, with whatever counters a case gives it. */
const counting = (mac: string, more: object) => ({
  mac,
  authorized: true,
  connected_time: 30,
  ...more,
});

describe('openwrt clients', () => {
  it('reads a station counter from the client side and leaves out a station without one', async () => {
    const { adapter } = setup({
      'iwinfo assoclist phy0-ap0': {
        status: 'ok',
        data: {
          results: [
            counting('00:00:5E:00:53:01', { rx: { bytes: 7 }, tx: { bytes: 9 } }),
            counting('00:00:5E:00:53:02', { rx: { bytes: 7 } }),
            counting('00:00:5E:00:53:04', { rx: { bytes: -1 }, tx: { bytes: 2 ** 60 } }),
          ],
        },
      },
      'iwinfo assoclist phy1-ap0': { status: 'ok', data: { results: [] } },
    });
    const { clients } = await adapter.collectClients(config);
    expect(clients.find((item) => item.mac === '00:00:5e:00:53:01')!.traffic).toEqual({
      downloadBytes: 9,
      uploadBytes: 7,
      connectedSeconds: 30,
    });
    for (const mac of ['00:00:5e:00:53:02', '00:00:5e:00:53:04'])
      expect(clients.find((item) => item.mac === mac)).not.toHaveProperty('traffic');
  });

  it('lists stations by interface and keeps a lease as listed, not connected', async () => {
    const { adapter, calls } = setup();
    const reading = await adapter.collectClients(config);
    expect(reading.gaps).toEqual([]);
    expect(reading.notObserved).toEqual(['wired']);
    expect(reading.accessPoints).toEqual([
      { id: 'phy0-ap0', name: 'Synthetic net (phy0-ap0)', status: 'unknown' },
      { id: 'phy1-ap0', name: 'Synthetic net (phy1-ap0)', status: 'unknown' },
    ]);
    expect(reading.clients).toEqual([
      {
        id: '00:00:5e:00:53:01',
        mac: '00:00:5e:00:53:01',
        hostname: 'synthetic-phone',
        address: '192.0.2.21',
        linkType: 'wifi',
        online: true,
        accessPoint: { id: 'phy1-ap0', name: 'Synthetic net (phy1-ap0)' },
        band: '5',
        signalDbm: -58,
        signalPercent: null,
        // The fixture's counters are the access point's: what it sent is the client's download.
        traffic: { downloadBytes: 1000, uploadBytes: 1000, connectedSeconds: 3600 },
      },
      expect.objectContaining({ id: '00:00:5e:00:53:02', hostname: null, signalDbm: -71 }),
      {
        id: '00:00:5e:00:53:03',
        mac: '00:00:5e:00:53:03',
        hostname: 'synthetic-desktop',
        address: '192.0.2.23',
        linkType: 'unknown',
        online: false,
        accessPoint: null,
        band: null,
        signalDbm: null,
        signalPercent: null,
      },
    ]);
    // Only the listed reads: no scan, no write, nothing named by the router but its interfaces.
    expect(new Set(calls)).toEqual(
      new Set([
        'iwinfo devices',
        'iwinfo info phy0-ap0',
        'iwinfo assoclist phy0-ap0',
        'iwinfo info phy1-ap0',
        'iwinfo assoclist phy1-ap0',
        'luci-rpc getDHCPLeases',
      ]),
    );
  });

  it('does not ask a non access point for stations, and places a band only in its range', async () => {
    const { adapter, calls } = setup({
      'iwinfo info phy0-ap0': info(2437, 'Client'),
      'iwinfo info phy1-ap0': info(5955, 'Master (VLAN)', ''),
    });
    const reading = await adapter.collectClients(config);
    expect(calls).not.toContain('iwinfo assoclist phy0-ap0');
    expect(reading.accessPoints).toEqual([{ id: 'phy1-ap0', name: 'phy1-ap0', status: 'unknown' }]);
    expect(reading.clients[0]!.band).toBe('6');
  });

  it('keeps one station where it spoke last and does not invent signal or presence', async () => {
    const { adapter } = setup({
      'iwinfo assoclist phy0-ap0': ok({ results: [station(1, { inactive: 5 })] }),
      'iwinfo assoclist phy1-ap0': ok({
        results: [
          station(1, { inactive: 9000 }),
          station(4, { signal: 0, authorized: false }),
          station(5, { authorized: undefined }),
          { mac: 'nonsense' },
        ],
      }),
    });
    const reading = await adapter.collectClients(config);
    const byId = new Map(reading.clients.map((client) => [client.id, client]));
    expect(byId.get('00:00:5e:00:53:01')).toMatchObject({ band: '2.4', online: true });
    expect(byId.get('00:00:5e:00:53:04')).toMatchObject({ signalDbm: null, online: false });
    expect(byId.get('00:00:5e:00:53:05')).toMatchObject({ online: false });
    expect(reading.gaps).toEqual(expect.arrayContaining(['presence-unknown', 'unreadable-items']));
  });

  it('says leases are missing when the plugin is not there, and keeps the stations', async () => {
    const { adapter } = setup({ 'luci-rpc getDHCPLeases': { status: 'absent' } });
    const reading = await adapter.collectClients(config);
    expect(reading.gaps).toEqual(['leases-unavailable']);
    expect(reading.clients.map((client) => client.hostname)).toEqual([null, null]);
  });

  it.each([
    ['iwinfo is not installed', { 'iwinfo devices': { status: 'absent' } }],
    [
      'no station list can be read',
      {
        'iwinfo assoclist phy0-ap0': { status: 'denied' },
        'iwinfo assoclist phy1-ap0': { status: 'denied' },
      },
    ],
  ] as const)('reports Wi-Fi as unknown, not empty, when %s', async (_label, over) => {
    const { adapter } = setup(over);
    const reading = await adapter.collectClients(config);
    expect(reading.accessPoints).toBeNull();
    expect(reading.notObserved).toEqual(['wired', 'wireless']);
    expect(reading.clients.every((client) => !client.online)).toBe(true);
  });

  it('keeps what one radio gave when another fails, and says the list is partial', async () => {
    const { adapter } = setup({ 'iwinfo assoclist phy0-ap0': { status: 'failed' } });
    const reading = await adapter.collectClients(config);
    expect(reading.gaps).toContain('page-failed');
    expect(reading.notObserved).toEqual(['wired']);
  });

  it('counts a floor when a radio could not be asked who is on it', async () => {
    const { adapter } = setup({ 'iwinfo info phy0-ap0': { status: 'failed' } });
    const reading = await adapter.collectClients(config);
    expect(reading.gaps).toEqual(
      expect.arrayContaining(['access-points-unavailable', 'page-failed']),
    );
  });

  it('does not measure zero when no interface name could be read', async () => {
    const { adapter } = setup({ 'iwinfo devices': ok({ devices: ['wlan0;reboot'] }) });
    const reading = await adapter.collectClients(config);
    expect(reading.accessPoints).toBeNull();
    expect(reading.notObserved).toEqual(['wired', 'wireless']);
  });

  it('measures zero on a router with no wireless interface', async () => {
    const { adapter } = setup({ 'iwinfo devices': ok({ devices: [] }) });
    const reading = await adapter.collectClients(config);
    expect(reading.accessPoints).toEqual([]);
    expect(reading.notObserved).toEqual(['wired']);
  });

  it('bounds the interfaces it reads and never sends back a name that is not one', async () => {
    const names = Array.from({ length: 20 }, (_, i) => `wlan${i}`);
    const { adapter, calls } = setup({
      'iwinfo devices': ok({ devices: ['../etc', 'a'.repeat(16), 'wlan0;reboot', ...names] }),
    });
    const reading = await adapter.collectClients(config);
    expect(reading.gaps).toEqual(
      expect.arrayContaining(['truncated', 'unreadable-items', 'access-points-unavailable']),
    );
    expect(calls.filter((call) => call.startsWith('iwinfo info'))).toHaveLength(16);
    expect(calls.join()).not.toMatch(/etc|reboot|aaaa/);
  });

  it('fails when neither radios nor leases can be read', async () => {
    const { adapter } = setup({
      'iwinfo devices': { status: 'denied' },
      'luci-rpc getDHCPLeases': { status: 'denied' },
    });
    await expect(adapter.collectClients(config)).rejects.toMatchObject({ kind: 'refused' });
  });

  const missing: UbusResult = { status: 'absent' };
  const gone = { 'iwinfo devices': missing, 'luci-rpc getDHCPLeases': missing };
  const radios = (status: 'denied' | 'failed'): Record<string, UbusResult> => ({
    'iwinfo assoclist phy0-ap0': { status },
    'iwinfo assoclist phy1-ap0': { status },
    'luci-rpc getDHCPLeases': missing,
  });

  it.each([
    ['neither package is installed', gone, 'unsupported'],
    [
      'one is missing and the other refused',
      { ...gone, 'iwinfo devices': { status: 'denied' } },
      'refused',
    ],
    ['the stations are refused and leases missing', radios('denied'), 'refused'],
    ['the stations fail and leases are missing', radios('failed'), 'unavailable'],
    [
      'no interface name can be read and leases are missing',
      { 'iwinfo devices': ok({ devices: ['wlan0;reboot'] }), 'luci-rpc getDHCPLeases': missing },
      'unavailable',
    ],
  ] as const)('tells why nothing was read when %s', async (_label, over, kind) => {
    const { adapter } = setup(over);
    await expect(adapter.collectClients(config)).rejects.toMatchObject({
      kind,
      networkFailure: kind,
    });
  });
});

describe('openwrt counters', () => {
  it('identifies each interface and its device, with the uptimes a comparison needs', async () => {
    const { adapter } = setup();
    expect(await adapter.collectCounters(config)).toEqual({
      uptimeSeconds: 93784,
      interfaces: [
        expect.objectContaining({ name: 'lan', device: 'br-lan', upSeconds: 93000 }),
        {
          name: 'wan',
          device: 'eth1',
          upSeconds: 86000,
          rxBytes: 123_456_789_000,
          txBytes: 4_567_890_000,
        },
        expect.objectContaining({ name: 'wan6', device: 'eth1', upSeconds: null }),
      ],
    });
  });

  it('blames no access list for reads the router does not have', async () => {
    const absent: UbusResult = { status: 'absent' };
    const { adapter } = setup({
      'system info': absent,
      'network.interface dump': absent,
      'network.device status': absent,
      'iwinfo devices': absent,
    });
    for (const read of [adapter.collect(config), adapter.collectCounters(config)])
      await expect(read).rejects.toMatchObject({ kind: 'unsupported' });
    await expect(adapter.collect(config)).rejects.toThrow(/rpcd-mod-iwinfo/);
  });

  it.each([
    ['denied', 'refused'],
    ['failed', 'unavailable'],
    ['absent', 'unsupported'],
  ] as const)('gives no sample when the counters read is %s', async (status, kind) => {
    const { adapter } = setup({ 'network.device status': { status } });
    await expect(adapter.collectCounters(config)).rejects.toMatchObject({ kind });
  });
});
