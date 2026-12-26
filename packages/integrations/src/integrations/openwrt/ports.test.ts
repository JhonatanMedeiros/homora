/** The router's ports, from what it declares and reports to what the summary says. */
import { describe, expect, it, vi } from 'vitest';
import { fixture } from '../../../test-support/integration-test-support.js';
import type { UbusResult, UbusTransport } from '../../ubus.js';
import { createOpenWrtAdapter } from './backend.js';
import { parseSummary } from './contracts.js';

// Synthetic values only: nothing here identifies a real router, network or client.
const config = {
  url: 'https://router.example.test',
  username: 'homora',
  secret: 'password-SYNTHETIC',
};
type Status = Record<string, Record<string, unknown>>;
type Interface = Record<string, unknown>;
const board = () => fixture('openwrt/board-json-dsa.json') as Record<string, unknown>;
const status = () => fixture('openwrt/port-status-dsa.json') as Status;
const interfaces = () =>
  (fixture('openwrt/port-interfaces-dsa.json') as { interface: Interface[] }).interface;

const ok = (data: unknown): UbusResult => ({ status: 'ok', data });
const logical = (name: string, device: string, more: Interface = {}) => ({
  interface: name,
  up: true,
  device,
  l3_device: device,
  route: [],
  ...more,
});
const defaultRoute = (target = '0.0.0.0') => [{ target, mask: 0, nexthop: '192.0.2.254' }];
const socket = (more: Record<string, unknown> = {}) => ({
  present: true,
  type: 'Network device',
  up: true,
  carrier: true,
  ...more,
});

async function summarize({
  declared = ok(board()),
  devices = ok(status()),
  dump = interfaces(),
  wireless = ['phy0-ap0'],
}: {
  declared?: UbusResult;
  devices?: UbusResult;
  dump?: Interface[];
  wireless?: string[];
} = {}) {
  const answers: Record<string, UbusResult> = {
    'system info': ok({ uptime: 100 }),
    'network.interface dump': ok({ interface: dump }),
    'network.device status': devices,
    'iwinfo devices': ok({ devices: wireless }),
    'luci-rpc getBoardJSON': declared,
  };
  const ubus = vi.fn<UbusTransport>(
    async (call) => answers[`${call.object} ${call.method}`] ?? { status: 'absent' },
  );
  return createOpenWrtAdapter(ubus, (code) => new Error(code)).collect(config);
}

async function portsOf(input?: Parameters<typeof summarize>[0]) {
  const { routerPorts } = await summarize(input);
  if (routerPorts?.status !== 'ok') throw new Error(`No ports: ${routerPorts?.status}`);
  return routerPorts.ports;
}
const rolesOf = async (input?: Parameters<typeof summarize>[0]) =>
  Object.fromEntries((await portsOf(input)).map((port) => [port.name, port.role]));
const declaring = (network: Record<string, unknown>) => ok({ network });

describe('openwrt router ports', () => {
  it('lists the declared ports by name, with link, speed and role', async () => {
    expect(await portsOf()).toEqual([
      { name: 'lan1', role: 'lan', state: 'link', speedMbps: 1000 },
      { name: 'lan2', role: 'lan', state: 'no-link', speedMbps: null },
      { name: 'lan3', role: 'lan', state: 'disabled', speedMbps: null },
      { name: 'lan4', role: 'lan', state: 'link', speedMbps: 100 },
      // Declared and not listed by netifd: nothing is known of it.
      { name: 'sfp', role: null, state: 'unread', speedMbps: null },
      // With link, and a driver that reports no speed.
      { name: 'wan', role: 'wan', state: 'link', speedMbps: null },
    ]);
  });

  it('keeps no address, model or anything else of what the router sent', async () => {
    const summary = await summarize();
    expect(JSON.stringify(summary)).not.toMatch(/00:00:5e|192\.0\.2|Synthetic router|macaddr/i);
    expect(parseSummary(summary)).toEqual(summary);
  });

  it('keeps neither the factory Wi-Fi password nor its network name', async () => {
    expect(JSON.stringify(board())).toContain('SYNTHETIC-factory-wifi-key');
    expect(JSON.stringify(await summarize())).not.toMatch(/SYNTHETIC-factory/);
  });

  it('gives a speed only with link, whatever the router still reports', async () => {
    const devices = status();
    devices.lan2!.speed = '1000F';
    devices.lan3 = { ...devices.lan3, carrier: true, speed: '1000F' };
    devices.lan4!.speed = 'fast';
    const ports = await portsOf({ devices: ok(devices) });
    expect(ports.slice(1, 4).map((port) => [port.state, port.speedMbps])).toEqual([
      ['no-link', null],
      ['disabled', null],
      ['link', null],
    ]);
  });

  it('never draws a bridge, VLAN, radio, CPU interface or what is not a port', async () => {
    const declared = declaring({
      lan: { ports: ['br-lan', 'eth0', 'eth0.1', 'phy0-ap0', 'tun0', 'lan1', '../x'] },
      wan: { device: '/dev/cdc-wdm0' },
    });
    const devices = status();
    devices.tun0 = { present: true, type: 'tunnel', up: true, carrier: true };
    expect((await portsOf({ declared, devices: ok(devices) })).map((port) => port.name)).toEqual([
      'lan1',
    ]);
  });

  it.each([
    { device: 'wwan', protocol: 'modemmanager' },
    { device: 'modem.103', protocol: 'dhcp' },
    { device: '/dev/cdc-wdm0', protocol: 'qmi' },
  ])('leaves out a cellular uplink declared as $device', async (wan) => {
    const declared = declaring({ lan: { ports: ['lan1'] }, wan });
    expect((await portsOf({ declared })).map((port) => port.name)).toEqual(['lan1']);
  });

  it('confirms ports without ethtool, where no device says its kind', async () => {
    const devices = ok({ eth0: socket(), eth1: socket() });
    const declared = ok(fixture('openwrt/board-json-x86.json'));
    const dump = [logical('lan', 'eth0'), logical('wan', 'eth1', { route: defaultRoute() })];
    expect(await portsOf({ declared, devices, dump })).toEqual([
      { name: 'eth0', role: 'lan', state: 'link', speedMbps: null },
      { name: 'eth1', role: 'wan', state: 'link', speedMbps: null },
    ]);
  });

  it('follows the default route through PPPoE and IPv6 alone', async () => {
    const lan = logical('lan', 'br-lan');
    const pppoe = logical('wan', 'wan', { l3_device: 'pppoe-wan', route: defaultRoute() });
    const ipv6 = logical('wan6', 'wan', { route: defaultRoute('::') });
    for (const wan of [pppoe, ipv6])
      expect(await rolesOf({ dump: [lan, wan] })).toMatchObject({ wan: 'wan', lan1: 'lan' });
  });

  it('goes up from a VLAN to its port, by name or by what the device says', async () => {
    for (const [device, vlan] of [
      ['wan.10', { present: true, type: 'VLAN' }],
      ['internet', { present: true, type: '8021q', parent: 'wan', vid: 10 }],
    ] as const) {
      const devices = ok({ ...status(), [device]: vlan });
      const dump = [logical('wan', device, { route: defaultRoute() })];
      expect(await rolesOf({ devices, dump })).toMatchObject({ wan: 'wan', lan1: null });
    }
  });

  it('takes the WAN from the configuration in use, not from the factory one', async () => {
    const devices = status();
    devices['br-lan']!['bridge-members'] = ['wan', 'lan2', 'lan3', 'lan4'];
    const dump = [logical('lan', 'br-lan'), logical('wan', 'lan1', { route: defaultRoute() })];
    expect(await rolesOf({ devices: ok(devices), dump })).toMatchObject({
      lan1: 'wan',
      wan: 'lan',
    });
  });

  it('reads which members carry one VLAN of a filtering bridge', async () => {
    const devices = status();
    devices['br-lan'] = {
      ...devices['br-lan'],
      'bridge-members': ['lan1', 'lan2', 'lan3', 'lan4', 'wan'],
      'bridge-vlans': [
        { id: 1, ports: ['lan1:u*', 'lan2:u*', 'lan4:t'] },
        { id: 2, ports: ['wan', 'lan4:t'] },
      ],
    };
    devices['br-lan.1'] = { present: true, type: 'VLAN' };
    devices['br-lan.2'] = { present: true, type: 'VLAN' };
    const dump = [
      logical('lan', 'br-lan.1'),
      logical('wan', 'br-lan.2', { route: defaultRoute() }),
    ];
    expect(await rolesOf({ devices: ok(devices), dump })).toMatchObject({
      lan1: 'lan',
      lan2: 'lan',
      lan3: null,
      // A trunk on both is neither.
      lan4: null,
      wan: 'wan',
    });
    // On the bridge itself, which VLAN it is on is not said.
    const bare = [logical('lan', 'br-lan')];
    expect(Object.values(await rolesOf({ devices: ok(devices), dump: bare }))).not.toContain('lan');
  });

  it('gives no role on a router used as an access point, whose lan has the route', async () => {
    const dump = [logical('lan', 'br-lan', { route: defaultRoute() })];
    expect(Object.values(await rolesOf({ dump }))).toEqual(Array.from({ length: 6 }, () => null));
  });

  it.each([
    ['there is no default route', [logical('lan', 'br-lan'), logical('wan', 'wan')]],
    [
      'the interface with it is down',
      [logical('wan', 'wan', { up: false, route: defaultRoute() })],
    ],
    [
      'the route is not to everywhere',
      [logical('wan', 'wan', { route: [{ target: '192.0.2.0', mask: 24 }] })],
    ],
    ['it goes out over Wi-Fi', [logical('wwan', 'phy0-sta0', { route: defaultRoute() })]],
  ])('names no WAN when %s', async (_label, dump) => {
    expect(Object.values(await rolesOf({ dump }))).not.toContain('wan');
  });

  it('keeps the declared ports as unread when the status cannot be read', async () => {
    const ports = await portsOf({ devices: { status: 'failed' } });
    expect(new Set(ports.map((port) => port.state))).toEqual(new Set(['unread']));
  });

  it('explains a swconfig switch instead of showing the CPU port', async () => {
    const declared = ok({
      switch: { switch0: { ports: [{ num: 0, device: 'eth0' }] } },
      network: { lan: { device: 'eth0.1' }, wan: { device: 'eth0.2' } },
    });
    expect((await summarize({ declared })).routerPorts).toEqual({ status: 'swconfig' });
  });

  it.each([
    ['denied', { status: 'denied' } as const],
    ['absent', { status: 'absent' } as const],
    ['failed', { status: 'failed' } as const],
    ['failed', ok([])],
    ['failed', ok({})],
    ['none', ok({ model: { name: 'Synthetic' } })],
  ])('says %s and leaves the rest of the summary as it was (%#)', async (expected, declared) => {
    const summary = await summarize({ declared });
    expect(summary.routerPorts).toEqual({ status: expected });
    // The call is optional, so it does not make the summary incomplete.
    expect(summary.notRead).not.toContain('luci-rpc getBoardJSON');
    expect(summary.interfaces).toHaveLength(2);
  });

  it('accepts a summary read before ports were, and refuses a malformed one', async () => {
    const { routerPorts, ...older } = await summarize();
    expect(parseSummary(older)).toMatchObject({ routerPorts: null });
    for (const broken of [{ status: 'ok', ports: [] }, { status: 'free' }])
      expect(parseSummary({ ...older, routerPorts: broken })).toBeNull();
    expect(routerPorts?.status).toBe('ok');
  });
});
