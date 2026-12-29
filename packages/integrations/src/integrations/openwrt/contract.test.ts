/**
 * The adapter contract over a fake ubus transport. The shared harness assumes the GET transport,
 * so the same classes of answer are covered here: input, the calls made, secrets, refusals,
 * wrong shapes, oversized answers, transport errors and bounded output.
 */
import { describe, expect, it, vi } from 'vitest';
import { fixture, long, urlCases } from '../../../test-support/integration-test-support.js';
import type { UbusReadCall, UbusResult, UbusTransport } from '../../ubus.js';
import { OpenWrtError, createOpenWrtAdapter, type OpenWrtConfig } from './backend.js';
import { parseSummary } from './contracts.js';
import { createOpenWrtPresentation } from './frontend.js';
import { en } from './messages.en.js';
import { ptBR } from './messages.pt-br.js';
import { createOpenWrtRegistration } from './registration.js';

// Synthetic values only: nothing here identifies a real router, network or client.
export const validConfig: OpenWrtConfig = {
  url: 'https://router.example.test',
  username: 'homora',
  secret: 'password-SYNTHETIC',
};

export const answers: Record<string, unknown> = {
  'system board': fixture('openwrt/system-board.json'),
  'system info': fixture('openwrt/system-info.json'),
  'network.interface dump': fixture('openwrt/interface-dump.json'),
  'network.device status': fixture('openwrt/device-status.json'),
  'iwinfo devices': fixture('openwrt/iwinfo-devices.json'),
  'iwinfo info': fixture('openwrt/iwinfo-info.json'),
  'iwinfo assoclist': fixture('openwrt/iwinfo-assoclist.json'),
  'luci-rpc getDHCPLeases': fixture('openwrt/dhcp-leases.json'),
  'luci-rpc getBoardJSON': fixture('openwrt/board-json-x86.json'),
};
type Answer = UbusResult | Error | undefined;

function setup(over: (name: string, call: UbusReadCall) => Answer = () => undefined) {
  const calls: UbusReadCall[] = [];
  const ubus = vi.fn<UbusTransport>(async (call) => {
    calls.push(call);
    const name = `${call.object} ${call.method}`;
    const answer = over(name, call) ?? { status: 'ok', data: answers[name] };
    if (answer instanceof Error) throw answer;
    return answer;
  });
  return { adapter: createOpenWrtAdapter(ubus, (code) => new Error(code)), calls, ubus };
}
const ok = (data: unknown): UbusResult => ({ status: 'ok', data });
const expected = {
  version: '25.12.7',
  uptimeSeconds: 93784,
  interfaces: [
    { name: 'lan', device: 'br-lan', up: true, rxBytes: 5_000_000_000, txBytes: 7_000_000_000 },
    { name: 'wan', device: 'eth1', up: true, rxBytes: 123_456_789_000, txBytes: 4_567_890_000 },
    { name: 'wan6', device: 'eth1', up: false, rxBytes: 123_456_789_000, txBytes: 4_567_890_000 },
  ],
  wirelessInterfaces: 2,
  notRead: [],
  routerPorts: {
    status: 'ok',
    ports: [
      { name: 'eth0', role: null, state: 'unread', speedMbps: null },
      { name: 'eth1', role: null, state: 'link', speedMbps: null },
    ],
  },
};

describe('openwrt adapter contract', () => {
  it.each([
    ...urlCases(['http://router.example.test', 'https://router.example.test/cgi-bin']).map(
      ({ label, url }) => ({ label, config: { ...validConfig, url } }),
    ),
    { label: 'empty username', config: { ...validConfig, username: '' } },
    { label: 'username with a space', config: { ...validConfig, username: 'a b' } },
    { label: 'oversized username', config: { ...validConfig, username: 'a'.repeat(65) } },
    { label: 'empty password', config: { ...validConfig, secret: '' } },
    { label: 'password with a newline', config: { ...validConfig, secret: 'a\nb' } },
    { label: 'oversized password', config: { ...validConfig, secret: long } },
    { label: 'null config', config: null },
  ])('rejects $label before any read', async ({ config }) => {
    const { adapter, ubus } = setup();
    const refused = /^(?:https-url-required|invalid-(?:config|data|token))$/;
    expect(() => adapter.validate(config as OpenWrtConfig)).toThrow(refused);
    await expect(adapter.collect(config as OpenWrtConfig)).rejects.toThrow(refused);
    expect(ubus).not.toHaveBeenCalled();
  });

  it('summarizes with reads that name no client, and keeps only the listed fields', async () => {
    const { adapter, calls } = setup();
    const summary = await adapter.collect(validConfig);
    expect(summary).toEqual(expected);
    expect(calls.map((call) => `${call.object} ${call.method}`)).toEqual([
      'system board',
      'system info',
      'network.interface dump',
      'network.device status',
      'iwinfo devices',
      'luci-rpc getBoardJSON',
    ]);
    expect(JSON.stringify(summary)).not.toMatch(
      /synthetic-router|00:00:5e|192\.0\.2|Synthetic net|password-SYNTHETIC/i,
    );
  });

  it.each(['denied', 'absent', 'failed'] as const)(
    'shows what was not read when a call is %s, never as zero',
    async (status) => {
      const { adapter } = setup((name) =>
        name === 'network.device status' || name === 'iwinfo devices' ? { status } : undefined,
      );
      const summary = await adapter.collect(validConfig);
      expect(summary.wirelessInterfaces).toBeNull();
      expect(summary.interfaces![0]).toMatchObject({ rxBytes: null, txBytes: null });
      expect(summary.notRead).toEqual(['network.device status', 'iwinfo devices']);
    },
  );

  it('fails when nothing can be read, telling a refusal from a broken answer', async () => {
    for (const [answer, kind] of [
      [{ status: 'denied' } as const, 'refused'],
      [ok('garbage'), 'unavailable'],
    ] as const) {
      const { adapter } = setup(() => answer);
      await expect(adapter.collect(validConfig)).rejects.toMatchObject({ kind });
    }
  });

  it.each([
    ['network.interface dump', {}],
    ['network.interface dump', { interface: 'lan' }],
    ['network.interface dump', { interface: [{ interface: 'lan', up: 'yes' }] }],
    [
      'network.interface dump',
      { interface: Array.from({ length: 65 }, (_, i) => ({ interface: `if${i}`, up: true })) },
    ],
    ['network.device status', []],
    [
      'network.device status',
      Object.fromEntries(Array.from({ length: 513 }, (_, i) => [`d${i}`, {}])),
    ],
    ['iwinfo devices', { devices: Array.from({ length: 257 }, () => 'wlan0') }],
    ['system info', []],
    ['system board', null],
  ])('drops %s when its answer is out of shape or bounds (%#)', async (name, data) => {
    const { adapter } = setup((read) => (read === name ? ok(data) : undefined));
    const summary = await adapter.collect(validConfig);
    expect(summary.notRead).toContain(name);
  });

  it('leaves out a byte counter it cannot hold exactly or that is not a count', async () => {
    const { adapter } = setup((name) =>
      name === 'network.device status'
        ? ok({
            'br-lan': { statistics: { rx_bytes: 2 ** 60, tx_bytes: 1 } },
            eth1: { statistics: { rx_bytes: -1, tx_bytes: '5' } },
          })
        : undefined,
    );
    const summary = await adapter.collect(validConfig);
    expect(summary.interfaces!.map((item) => item.rxBytes)).toEqual([null, null, null]);
  });

  it.each([
    [Object.assign(new Error('x'), { code: 'DEPTH_ZERO_SELF_SIGNED_CERT' }), 'certificate'],
    [Object.assign(new Error('x'), { code: 'ERR_TLS_CERT_ALTNAME_INVALID' }), 'certificate'],
    [new Error('Integration authentication failed.'), 'auth'],
    [new Error('HTTP response 403.'), 'auth'],
    [new Error('HTTP response 429.'), 'rate-limited'],
    [new Error('HTTP response 502.'), 'unavailable'],
    [new Error('REMOTE-BODY-MARKER password-SYNTHETIC'), 'unavailable'],
    [new Error('Invalid JSON-RPC response.'), 'unavailable'],
  ])('turns a transport failure into a fixed error (%#)', async (thrown, kind) => {
    for (const read of ['collect', 'collectClients', 'collectCounters'] as const) {
      const { adapter } = setup(() => thrown);
      const error = await adapter[read](validConfig).then(
        () => null,
        (value: unknown) => value,
      );
      expect(error).toBeInstanceOf(OpenWrtError);
      expect(error).toMatchObject({ kind, networkFailure: kind });
      expect((error as Error).message).not.toMatch(/REMOTE-BODY-MARKER|SYNTHETIC/);
    }
  });

  it('pauses automatic reads after a rejected login, not after a passing failure', () => {
    const { retryDelaySeconds } = createOpenWrtRegistration((code) => new Error(code));
    expect(retryDelaySeconds!(new OpenWrtError('auth'))).toBe(60);
    expect(retryDelaySeconds!(new OpenWrtError('unavailable'))).toBeNull();
  });

  it('displays the summary, with a dash for what is missing and a measured zero kept', () => {
    // The screen's formatter writes the numbers; this one shows what it was handed.
    const presentation = createOpenWrtPresentation((key) => key, {
      number: String,
      bytes: (value) => `${value} B`,
    });
    expect(presentation.stats(expected)).toEqual(
      expect.arrayContaining([
        { field: 'interfacesUp', label: 'openwrt.interfacesUp', value: '2/3' },
        {
          field: 'interfaces',
          label: 'wan · openwrt.receivedSent',
          value: '123456789000\u00A0B / 4567890000\u00A0B',
        },
      ]),
    );
    const partial = presentation.stats({
      ...expected,
      wirelessInterfaces: 0,
      uptimeSeconds: null,
      interfaces: [{ name: 'wan', device: null, up: false, rxBytes: null, txBytes: 0 }],
      notRead: ['system info'],
    });
    expect(partial).toEqual(
      expect.arrayContaining([
        { field: 'wirelessInterfaces', label: 'openwrt.wirelessInterfaces', value: '0' },
        { field: 'uptime', label: 'openwrt.uptime', value: '—' },
        { field: 'interfaces', label: 'wan · openwrt.receivedSent', value: '— / 0\u00A0B' },
        { field: 'notice', label: 'openwrt.notRead', value: 'openwrt.notRead.systemInfo' },
      ]),
    );
    const pt = createOpenWrtPresentation((key) => ptBR[key as keyof typeof ptBR] ?? key, {
      number: String,
      bytes: (value) => `${value} B`,
    });
    const english = createOpenWrtPresentation((key) => en[key as keyof typeof en] ?? key, {
      number: String,
      bytes: (value) => `${value} B`,
    });
    const allUnread = {
      ...expected,
      notRead: [
        'system board',
        'system info',
        'network.interface dump',
        'network.device status',
        'iwinfo devices',
      ],
    };
    expect(pt.stats(allUnread)).toContainEqual({
      field: 'notice',
      label: ptBR['openwrt.notRead'],
      value: 'versão, tempo ligado, interfaces, contadores de interface, interfaces sem fio',
    });
    expect(english.stats(allUnread)).toContainEqual({
      field: 'notice',
      label: en['openwrt.notRead'],
      value: 'version, uptime, interfaces, interface counters, wireless interfaces',
    });
    expect(parseSummary({ ...expected, interfaces: [{ name: '' }] })).toBeNull();
    expect(presentation.stats({ version: 1 })).toBeNull();
  });
});

describe('openwrt answers recorded from a virtual router', () => {
  const recorded = fixture('openwrt/recorded.json') as Record<string, unknown>;
  const router = () => setup((name) => ({ status: 'ok', data: recorded[name] }));

  it('summarizes what OpenWrt 25.12.7 sent', async () => {
    const summary = await router().adapter.collect(validConfig);
    expect(summary).toMatchObject({
      version: '25.12.7',
      uptimeSeconds: 1479,
      wirelessInterfaces: 1,
      notRead: [],
    });
    expect(summary.interfaces?.map(({ name, device, rxBytes }) => [name, device, rxBytes])).toEqual(
      [
        ['lab', 'br-lab', 1024],
        ['lan', 'br-lan', 1100711],
        ['wan', 'eth1', 1620],
        ['wan6', 'eth1', 1620],
      ],
    );
  });

  it('lists ports from a status without speed, with the default route over IPv6', async () => {
    // The board description was not recorded: it is written by hand for the recorded devices.
    const board = fixture('openwrt/board-json-x86.json');
    const { adapter } = setup((name) => ({
      status: 'ok',
      data: name === 'luci-rpc getBoardJSON' ? board : recorded[name],
    }));
    expect((await adapter.collect(validConfig)).routerPorts).toEqual({
      status: 'ok',
      ports: [
        { name: 'eth0', role: 'lan', state: 'link', speedMbps: null },
        { name: 'eth1', role: 'wan', state: 'link', speedMbps: null },
      ],
    });
  });

  it('reads stations and both lease families', async () => {
    const reading = await router().adapter.collectClients(validConfig);
    expect(
      reading.clients.map(({ hostname, linkType, online, band, signalDbm }) => [
        hostname,
        linkType,
        online,
        band,
        signalDbm,
      ]),
    ).toEqual([
      ['synthetic-phone', 'wifi', true, '2.4', -20],
      ['synthetic-laptop', 'wifi', true, '2.4', -20],
      // Wired here, but a lease does not say so.
      ['synthetic-desktop', 'unknown', false, null, null],
    ]);
    // What the access point sent is what the station downloaded.
    expect(reading.clients[0]?.traffic).toEqual({
      downloadBytes: 62269,
      uploadBytes: 64938,
      connectedSeconds: 1344,
    });
    expect(reading.gaps).toEqual([]);
    expect(reading.notObserved).toEqual(['wired']);
  });
});
