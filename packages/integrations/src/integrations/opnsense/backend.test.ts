import { describe, expect, it, vi } from 'vitest';
import type { IntegrationTransport } from '../../backend.js';
import { fixture } from '../../../test-support/integration-test-support.js';
import { OPNSENSE_PATHS, createOpnSenseAdapter, type OpnSenseConfig } from './backend.js';
import { createOpnSensePresentation } from './frontend.js';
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
    expect(paths).toEqual([OPNSENSE_PATHS.arp, OPNSENSE_PATHS.ndp]);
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
      { label: 'opnsense.version', value: 'OPNsense 26.7.11-amd64' },
      { label: 'opnsense.uptime', value: '1 h 2 min' },
      { label: 'opnsense.states', value: '0 / 10' },
      { label: 'LAN · opnsense.receivedSent', value: '0\u00A0B / 0\u00A0B' },
      { label: 'opnsense.notRead', value: 'uptime' },
    ]);
    expect(presentation.stats({ version: 'not-a-product' })).toBeNull();
  });
});
