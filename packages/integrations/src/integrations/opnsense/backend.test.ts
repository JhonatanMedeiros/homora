import { describe, expect, it, vi } from 'vitest';
import type { IntegrationTransport } from '../../backend.js';
import { fixture } from '../../../test-support/integration-test-support.js';
import { OPNSENSE_PATHS, createOpnSenseAdapter, type OpnSenseConfig } from './backend.js';
import { createOpnSensePresentation } from './frontend.js';
import { en } from './messages.en.js';
import { ptBR } from './messages.pt-br.js';
import { createOpnSenseRegistration } from './registration.js';

const config: OpnSenseConfig = {
  url: 'https://firewall.example.test',
  tokenId: 'SyntheticKey1234567890AB',
  secret: 'SyntheticSecret1234567890',
};

const bodies: Record<string, unknown> = {
  [OPNSENSE_PATHS.information]: fixture('opnsense/summary.json'),
  [OPNSENSE_PATHS.time]: fixture('opnsense/summary.json'),
  [OPNSENSE_PATHS.states]: fixture('opnsense/summary.json'),
  [OPNSENSE_PATHS.statistics]: fixture('opnsense/summary.json'),
  [OPNSENSE_PATHS.arp]: fixture('opnsense/arp.json'),
  [OPNSENSE_PATHS.ndp]: fixture('opnsense/ndp.json'),
  [OPNSENSE_PATHS.leases4]: fixture('opnsense/leases.json'),
  [OPNSENSE_PATHS.leases6]: fixture('opnsense/leases6.json'),
};

function setup(statusFor: (path: string) => number = () => 200) {
  const paths: string[] = [];
  const transport = vi.fn<IntegrationTransport>(async (request) => {
    paths.push(request.path);
    expect(request.path).not.toContain('?');
    expect(request.path).not.toContain('resolve');
    expect(request.authorization).toBe(
      `Basic ${Buffer.from(`${config.tokenId}:${config.secret}`).toString('base64')}`,
    );
    return { status: statusFor(request.path), body: bodies[request.path] };
  });
  return {
    paths,
    adapter: createOpnSenseAdapter(transport, (code) => new Error(code)),
  };
}

describe('OPNsense reads', () => {
  it('reads the summary without neighbors or leases', async () => {
    const { adapter, paths } = setup();
    const summary = await adapter.collect(config);
    expect(summary.interfaces).toEqual([
      { name: 'WAN', device: 'igc0', rxBytes: 1000, txBytes: 500 },
      { name: 'LAN', device: 'igc1', rxBytes: 0, txBytes: 0 },
    ]);
    expect(paths).toEqual([
      OPNSENSE_PATHS.information,
      OPNSENSE_PATHS.time,
      OPNSENSE_PATHS.states,
      OPNSENSE_PATHS.statistics,
    ]);
    expect(JSON.stringify(summary)).not.toMatch(/00:00:5e|192\.0\.2|synthetic-phone|Synthetic/i);
  });

  it('keeps a partial summary when interface statistics are refused', async () => {
    const { adapter } = setup((path) => (path === OPNSENSE_PATHS.statistics ? 403 : 200));
    await expect(adapter.collect(config)).resolves.toMatchObject({
      version: 'OPNsense 26.7.11-amd64',
      interfaces: null,
      notRead: ['interfaces'],
    });
  });

  it('lists a neighbor once and does not call Kea while leases are off', async () => {
    const { adapter, paths } = setup();
    const reading = await adapter.collectClients(config, { leases: false });
    expect(paths).toEqual([OPNSENSE_PATHS.arp, OPNSENSE_PATHS.ndp, OPNSENSE_PATHS.statistics]);
    expect(reading.clients).toEqual([
      expect.objectContaining({
        id: '00:00:5e:00:53:01',
        mac: '00:00:5e:00:53:01',
        hostname: 'synthetic-phone',
        address: '192.0.2.21',
        online: false,
        linkType: 'unknown',
        band: null,
        signalDbm: null,
        accessPoint: null,
      }),
    ]);
    expect(reading.gaps).toEqual(['presence-unknown']);
    expect(reading.notObserved).toEqual(['wired', 'wireless']);
    expect(reading.accessPoints).toBeNull();
    expect(JSON.stringify(reading)).not.toContain('must-not-be-kept');
  });

  it('reads Kea only when asked, and a lease is still not presence', async () => {
    const { adapter, paths } = setup();
    const reading = await adapter.collectClients(config, { leases: true });
    expect(paths).toEqual([
      OPNSENSE_PATHS.arp,
      OPNSENSE_PATHS.ndp,
      OPNSENSE_PATHS.leases4,
      OPNSENSE_PATHS.leases6,
      OPNSENSE_PATHS.statistics,
    ]);
    expect(reading.clients.map((client) => client.id).sort()).toEqual([
      '00:00:5e:00:53:01',
      '00:00:5e:00:53:03',
      'duid:00:01:00:01:00:00:00:01',
    ]);
    expect(reading.clients.every((client) => client.online === false)).toBe(true);
    expect(JSON.stringify(reading)).not.toContain('synthetic-inactive');
  });

  it('keeps neighbors when Kea is missing or refused', async () => {
    const { adapter } = setup((path) => (path.startsWith('/api/kea/') ? 404 : 200));
    const missing = await adapter.collectClients(config, { leases: true });
    expect(missing.clients).toHaveLength(1);
    expect(missing.gaps).toEqual(
      expect.arrayContaining(['presence-unknown', 'leases-unavailable']),
    );

    const refused = setup((path) => (path.startsWith('/api/kea/') ? 403 : 200));
    const reading = await refused.adapter.collectClients(config, { leases: true });
    expect(reading.clients).toHaveLength(1);
    expect(reading.gaps).toContain('leases-unavailable');
  });

  it('does not turn a string flag on', async () => {
    const seen: string[] = [];
    const registration = createOpnSenseRegistration((code) => new Error(code));
    const transport = vi.fn<IntegrationTransport>(async (request) => {
      seen.push(request.path);
      return { status: 200, body: bodies[request.path] };
    });
    const read = registration.prepareNetworkClients!({
      publicConfig: { url: config.url, readDhcpLeases: 'true' },
      credentials: { tokenId: config.tokenId, secret: config.secret },
      transport,
    });
    await read();
    expect(seen).not.toContain(OPNSENSE_PATHS.leases4);
  });

  it('shows version and a measured zero, and a dash where a read failed', () => {
    const presentation = createOpnSensePresentation((key) => key, {
      number: String,
      bytes: (value) => `${value} B`,
    });
    const stats = presentation.stats({
      version: 'OPNsense 26.7.11-amd64',
      uptimeSeconds: 3723,
      states: { current: 0, limit: 10 },
      interfaces: [{ name: 'LAN', device: 'igc1', rxBytes: 0, txBytes: 0 }],
      notRead: ['uptime'],
    });
    expect(stats).toEqual([
      { field: 'version', label: 'opnsense.version', value: 'OPNsense 26.7.11-amd64' },
      { field: 'uptime', label: 'opnsense.uptime', value: '1 h 2 min' },
      { field: 'states', label: 'opnsense.states', value: '0 / 10' },
      { field: 'interfaces', label: 'LAN · opnsense.receivedSent', value: '0\u00A0B / 0\u00A0B' },
      { field: 'notice', label: 'opnsense.notRead', value: 'opnsense.notRead.uptime' },
    ]);
    const ptPresentation = createOpnSensePresentation(
      (key) => ptBR[key as keyof typeof ptBR] ?? key,
      { number: String, bytes: (value) => `${value} B` },
    );
    const enPresentation = createOpnSensePresentation((key) => en[key as keyof typeof en] ?? key, {
      number: String,
      bytes: (value) => `${value} B`,
    });
    const allUnread = {
      version: null,
      uptimeSeconds: null,
      states: null,
      interfaces: null,
      notRead: ['version', 'uptime', 'states', 'interfaces'],
    };
    expect(ptPresentation.stats(allUnread)).toContainEqual({
      field: 'notice',
      label: ptBR['opnsense.notRead'],
      value: 'versão, tempo ligado, estados, interfaces',
    });
    expect(enPresentation.stats(allUnread)).toContainEqual({
      field: 'notice',
      label: en['opnsense.notRead'],
      value: 'version, uptime, states, interfaces',
    });
    expect(presentation.stats({ version: 'not-a-product' })).toBeNull();
  });

  it('drops the firewall own MACs from neighbors while keeping static ARP rows of other devices', async () => {
    const stats = fixture('opnsense/statistics-virtual.json');
    const arpVirtual = fixture('opnsense/arp-virtual.json') as Record<string, unknown>[];
    const arpWithStaticOther = [
      ...arpVirtual,
      {
        mac: '02:00:5e:00:53:44',
        ip: '192.0.2.44',
        intf: 'em0',
        expired: false,
        expires: -1,
        permanent: true,
        type: 'ethernet',
        manufacturer: '',
        hostname: 'static-printer',
        intf_description: 'LAN',
      },
    ];
    const ndpVirtual = fixture('opnsense/ndp-virtual.json');
    const transport = vi.fn<IntegrationTransport>(async (request) => {
      if (request.path === OPNSENSE_PATHS.statistics) return { status: 200, body: stats };
      if (request.path === OPNSENSE_PATHS.arp) return { status: 200, body: arpWithStaticOther };
      if (request.path === OPNSENSE_PATHS.ndp) return { status: 200, body: ndpVirtual };
      return { status: 404, body: null };
    });
    const adapter = createOpnSenseAdapter(transport, (code) => new Error(code));
    const reading = await adapter.collectClients(config, { leases: false });
    const macs = reading.clients.flatMap((c) => (c.mac ? [c.mac] : [])).sort();
    expect(macs).toEqual([
      '02:00:5e:00:53:21',
      '02:00:5e:00:53:30',
      '02:00:5e:00:53:31',
      '02:00:5e:00:53:44',
    ]);
    expect(macs).not.toContain('02:00:5e:00:53:01');
    expect(macs).not.toContain('02:00:5e:00:53:02');
  });

  it('keeps all neighbors when get_interface_statistics fails during client collection', async () => {
    const arpVirtual = fixture('opnsense/arp-virtual.json');
    const transport = vi.fn<IntegrationTransport>(async (request) => {
      if (request.path === OPNSENSE_PATHS.statistics) return { status: 500, body: null };
      if (request.path === OPNSENSE_PATHS.arp) return { status: 200, body: arpVirtual };
      if (request.path === OPNSENSE_PATHS.ndp) return { status: 200, body: [] };
      return { status: 404, body: null };
    });
    const adapter = createOpnSenseAdapter(transport, (code) => new Error(code));
    const reading = await adapter.collectClients(config, { leases: false });
    expect(reading.clients.flatMap((c) => (c.mac ? [c.mac] : [])).sort()).toEqual([
      '02:00:5e:00:53:01',
      '02:00:5e:00:53:02',
      '02:00:5e:00:53:30',
    ]);
  });

  it('shows a truncation notice in the widget when interfaces exceed MAX_INTERFACES', () => {
    const presentation = createOpnSensePresentation((key) => key, {
      number: String,
      bytes: (value) => `${value} B`,
    });
    const interfaces = Array.from({ length: 65 }, (_, i) => ({
      name: `VLAN ${i}`,
      device: `vlan${i}`,
      rxBytes: 1,
      txBytes: 2,
    }));
    const stats = presentation.stats({
      version: 'OPNsense 26.7.11-amd64',
      uptimeSeconds: 120,
      states: { current: 1, limit: 10 },
      interfaces,
      notRead: [],
    });
    expect(stats).not.toBeNull();
    expect(stats).toContainEqual({
      field: 'notice',
      label: 'opnsense.interfacesTruncated',
      value: 'opnsense.interfacesTruncatedValue',
    });
  });

  it('fails the whole client read on transient ARP or NDP failures', async () => {
    const arp500 = setup((path) => (path === OPNSENSE_PATHS.arp ? 500 : 200));
    await expect(arp500.adapter.collectClients(config, { leases: false })).rejects.toMatchObject({
      kind: 'unavailable',
    });

    const ndp500 = setup((path) => (path === OPNSENSE_PATHS.ndp ? 500 : 200));
    await expect(ndp500.adapter.collectClients(config, { leases: false })).rejects.toMatchObject({
      kind: 'unavailable',
    });

    const arp429 = setup((path) => (path === OPNSENSE_PATHS.arp ? 429 : 200));
    await expect(arp429.adapter.collectClients(config, { leases: false })).rejects.toMatchObject({
      kind: 'rate-limited',
    });

    const badArpTransport = vi.fn<IntegrationTransport>(async (request) => {
      if (request.path === OPNSENSE_PATHS.arp) return { status: 200, body: { not: 'an array' } };
      return { status: 200, body: bodies[request.path] };
    });
    const badArp = createOpnSenseAdapter(badArpTransport, (code) => new Error(code));
    await expect(badArp.collectClients(config, { leases: false })).rejects.toMatchObject({
      kind: 'unavailable',
    });
  });

  it('keeps the other table with a gap when only one of ARP or NDP is denied or missing, and fails when both are', async () => {
    for (const status of [401, 403, 404]) {
      const onlyNdp = setup((path) => (path === OPNSENSE_PATHS.arp ? status : 200));
      const reading = await onlyNdp.adapter.collectClients(config, { leases: false });
      expect(reading.clients).toHaveLength(1);
      expect(reading.gaps).toEqual(
        expect.arrayContaining(['presence-unknown', 'unreadable-items']),
      );

      const onlyArp = setup((path) => (path === OPNSENSE_PATHS.ndp ? status : 200));
      const arpReading = await onlyArp.adapter.collectClients(config, { leases: false });
      expect(arpReading.clients).toHaveLength(1);
      expect(arpReading.gaps).toEqual(
        expect.arrayContaining(['presence-unknown', 'unreadable-items']),
      );
    }

    const both401 = setup((path) =>
      path === OPNSENSE_PATHS.arp || path === OPNSENSE_PATHS.ndp ? 401 : 200,
    );
    await expect(both401.adapter.collectClients(config, { leases: false })).rejects.toMatchObject({
      kind: 'auth',
    });

    const both403 = setup((path) =>
      path === OPNSENSE_PATHS.arp || path === OPNSENSE_PATHS.ndp ? 403 : 200,
    );
    await expect(both403.adapter.collectClients(config, { leases: false })).rejects.toMatchObject({
      kind: 'refused',
    });
  });
});
