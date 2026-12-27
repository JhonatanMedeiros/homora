import { describe, expect, it } from 'vitest';
import { fixture } from '../../../test-support/integration-test-support.js';
import {
  MAX_INTERFACES,
  parseArp,
  parseLeases,
  parseNdp,
  parseProductVersion,
  parseStates,
  parseStatistics,
  parseSummary,
  parseUptime,
} from './contracts.js';
import { opnsenseDefinition } from './definition.js';
import { en } from './messages.en.js';

const summary = () => fixture('opnsense/summary.json');

describe('OPNsense interface statistics', () => {
  it('counts each device once and drops the address carried in the key', () => {
    const parsed = parseStatistics(summary());
    expect(parsed).toEqual([
      { name: 'WAN', device: 'igc0', rxBytes: 1000, txBytes: 500 },
      { name: 'LAN', device: 'igc1', rxBytes: 0, txBytes: 0 },
    ]);
    expect(JSON.stringify(parsed)).not.toMatch(/00:00:5e|192\.0\.2|2001:db8|127\.0\.0\.1/i);
  });

  it('keeps the link row and drops loopback and pseudo devices', () => {
    const parsed = parseStatistics({
      statistics: {
        '[WAN] (em0) / 02:00:5e:00:53:01': {
          name: 'em0',
          address: '02:00:5e:00:53:01',
          network: '<Link#1>',
          'received-bytes': 9662,
          'sent-bytes': 22943,
        },
        '[WAN] (em0) / 192.0.2.15': {
          name: 'em0',
          address: '192.0.2.15',
          network: '192.0.2.0/24',
          'received-bytes': 4680,
          'sent-bytes': 12661,
        },
        '[LAB] (vlan01) / 02:00:5e:00:53:02': {
          name: 'vlan01',
          address: '02:00:5e:00:53:02',
          network: '<Link#2>',
          'received-bytes': 0,
          'sent-bytes': 42,
        },
        '[LAB] (vlan01) / 192.0.2.1': {
          name: 'vlan01',
          address: '192.0.2.1',
          network: '192.0.2.0/24',
          'received-bytes': 0,
          'sent-bytes': 0,
        },
        '[Loopback] (lo0) / lo0': {
          name: 'lo0',
          address: 'lo0',
          network: '<Link#3>',
          'received-bytes': 518338,
          'sent-bytes': 518338,
        },
        '[enc0] / enc0': {
          name: 'enc0',
          address: 'enc0',
          network: '<Link#4>',
          'received-bytes': 0,
          'sent-bytes': 0,
        },
        '[pfsync0] / pfsync0': {
          name: 'pfsync0',
          address: 'pfsync0',
          network: '<Link#5>',
          'received-bytes': 0,
          'sent-bytes': 0,
        },
        '[pflog0] / pflog0': {
          name: 'pflog0',
          address: 'pflog0',
          network: '<Link#6>',
          'received-bytes': 0,
          'sent-bytes': 9092,
        },
      },
    });
    expect(parsed).toEqual([
      { name: 'WAN', device: 'em0', rxBytes: 9662, txBytes: 22943 },
      { name: 'LAB', device: 'vlan01', rxBytes: 0, txBytes: 42 },
    ]);
  });

  it('keeps the link row when an address row reports a different total', () => {
    const parsed = parseStatistics({
      statistics: {
        '[WAN] (igc0) / 192.0.2.9': {
          name: 'igc0',
          address: '192.0.2.9',
          network: '192.0.2.0/24',
          'received-bytes': 9000,
          'sent-bytes': 9000,
        },
        '[WAN] (igc0) / 00:00:5e:00:53:10': {
          name: 'igc0',
          address: '00:00:5e:00:53:10',
          network: '<Link#1>',
          'received-bytes': 1000,
          'sent-bytes': 400,
        },
      },
    });
    expect(parsed).toEqual([{ name: 'WAN', device: 'igc0', rxBytes: 1000, txBytes: 400 }]);
    expect(JSON.stringify(parsed)).not.toContain('192.0.2.9');
  });

  it('keeps a PPPoE and a WireGuard link that have no MAC, apart from the NIC', () => {
    const parsed = parseStatistics({
      statistics: {
        '[WAN] (pppoe0) / pppoe0': {
          name: 'pppoe0',
          address: 'pppoe0',
          network: '<Link#8>',
          'received-bytes': 100,
          'sent-bytes': 40,
        },
        '[WAN] (pppoe0) / 192.0.2.50': {
          name: 'pppoe0',
          address: '192.0.2.50',
          network: '192.0.2.0/24',
          'received-bytes': 9,
          'sent-bytes': 9,
        },
        '[WAN] (em1) / 02:00:5e:00:53:01': {
          name: 'em1',
          address: '02:00:5e:00:53:01',
          network: '<Link#2>',
          'received-bytes': 500,
          'sent-bytes': 200,
        },
        '[wg0] / wg0': {
          name: 'wg0',
          address: 'wg0',
          network: '<Link#9>',
          'received-bytes': 7,
          'sent-bytes': 8,
        },
        '[gif0] / gif0': {
          name: 'gif0',
          address: 'gif0',
          network: '<Link#10>',
          'received-bytes': 3,
          'sent-bytes': 4,
        },
        '[lo1] / lo1': {
          name: 'lo1',
          address: 'lo1',
          network: '<Link#3>',
          'received-bytes': 99,
          'sent-bytes': 99,
        },
        '[enc1] / enc1': {
          name: 'enc1',
          address: 'enc1',
          network: '<Link#4>',
          'received-bytes': 1,
          'sent-bytes': 1,
        },
        '[pflog1] / pflog1': {
          name: 'pflog1',
          address: 'pflog1',
          network: '<Link#5>',
          'received-bytes': 1,
          'sent-bytes': 1,
        },
        '[pfsync1] / pfsync1': {
          name: 'pfsync1',
          address: 'pfsync1',
          network: '<Link#6>',
          'received-bytes': 1,
          'sent-bytes': 1,
        },
      },
    });
    expect(parsed).toEqual([
      { name: 'WAN', device: 'em1', rxBytes: 500, txBytes: 200 },
      { name: 'gif0', device: 'gif0', rxBytes: 3, txBytes: 4 },
      { name: 'WAN', device: 'pppoe0', rxBytes: 100, txBytes: 40 },
      { name: 'wg0', device: 'wg0', rxBytes: 7, txBytes: 8 },
    ]);
    expect(JSON.stringify(parsed)).not.toMatch(/192\.0\.2\.50|pppoe0 \/|02:00:5e/i);
  });

  it('does not treat a translated uptime as zero', () => {
    expect(parseUptime({ uptime: '1 day, 01:02:03' })).toBe(90_123);
    expect(parseUptime({ uptime: '1 dia, 01:02:03' })).toBeNull();
    expect(parseUptime({ uptime: '00:00:00' })).toBe(0);
  });

  it('drops an expired ARP row and the vendor name', () => {
    const parsed = parseArp(fixture('opnsense/arp.json'));
    expect(parsed).toEqual([
      { mac: '00:00:5e:00:53:01', address: '192.0.2.21', hostname: 'synthetic-phone' },
    ]);
    expect(JSON.stringify(parsed)).not.toContain('must-not-be-kept');
    expect(JSON.stringify(parsed)).not.toContain('synthetic-expired');
  });

  it('counts devices after filtering <Link#N> and truncates past MAX_INTERFACES without dropping summary fields', () => {
    const statistics: Record<string, unknown> = {};
    for (let i = 0; i < 33; i += 1) {
      const dev = `vlan${String(i).padStart(2, '0')}`;
      statistics[`[VLAN ${i}] (${dev}) / 02:00:5e:00:53:${i.toString(16).padStart(2, '0')}`] = {
        name: dev,
        network: `<Link#${i + 1}>`,
        'received-bytes': 10,
        'sent-bytes': 20,
      };
      for (const net of ['192.0.2.0/24', '2001:db8::/64', 'fe80::/64']) {
        statistics[`[VLAN ${i}] (${dev}) / ${net}`] = {
          name: dev,
          network: net,
          'received-bytes': 1,
          'sent-bytes': 2,
        };
      }
    }
    expect(Object.keys(statistics)).toHaveLength(132);
    expect(parseStatistics({ statistics })).toHaveLength(33);

    const many: Record<string, unknown> = {};
    for (let i = 0; i < MAX_INTERFACES + 3; i += 1) {
      const dev = `vlan${String(i).padStart(2, '0')}`;
      many[`[V${i}] (${dev}) / 02:00:5e:00:53:01`] = {
        name: dev,
        network: `<Link#${i + 1}>`,
        'received-bytes': 1,
        'sent-bytes': 2,
      };
    }
    const parsed = parseStatistics({ statistics: many });
    expect(parsed).toHaveLength(MAX_INTERFACES);

    const oversized = Array.from({ length: MAX_INTERFACES + 2 }, (_, i) => ({
      name: `V${i}`,
      device: `vlan${i}`,
      rxBytes: 1,
      txBytes: 2,
    }));
    const summaryData = parseSummary({
      version: 'OPNsense 26.7.11-amd64',
      uptimeSeconds: 120,
      states: { current: 5, limit: 100 },
      interfaces: oversized,
      notRead: [],
    });
    expect(summaryData).not.toBeNull();
    expect(summaryData?.version).toBe('OPNsense 26.7.11-amd64');
    expect(summaryData?.uptimeSeconds).toBe(120);
    expect(summaryData?.states).toEqual({ current: 5, limit: 100 });
    expect(summaryData?.interfaces).toHaveLength(MAX_INTERFACES);
    expect(summaryData?.interfacesTruncated).toBe(true);
  });

  it('accepts Unicode interface descriptions up to 64 chars and rejects control chars, IPs and MACs', () => {
    const long64 = 'É'.repeat(64);
    const parsed = parseStatistics({
      statistics: {
        '[Escritório Principal] (igc0) / 02:00:5e:00:53:01': {
          name: 'igc0',
          network: '<Link#1>',
          'received-bytes': 1,
          'sent-bytes': 2,
        },
        [`[${long64}] (igc1) / 02:00:5e:00:53:02`]: {
          name: 'igc1',
          network: '<Link#2>',
          'received-bytes': 1,
          'sent-bytes': 2,
        },
        [`[${long64}x] (igc2) / 02:00:5e:00:53:03`]: {
          name: 'igc2',
          network: '<Link#3>',
          'received-bytes': 1,
          'sent-bytes': 2,
        },
        '[192.0.2.10] (igc3) / 02:00:5e:00:53:04': {
          name: 'igc3',
          network: '<Link#4>',
          'received-bytes': 1,
          'sent-bytes': 2,
        },
        '[2001:db8::1] (igc4) / 02:00:5e:00:53:05': {
          name: 'igc4',
          network: '<Link#5>',
          'received-bytes': 1,
          'sent-bytes': 2,
        },
        '[02:00:5e:00:53:06] (igc5) / 02:00:5e:00:53:06': {
          name: 'igc5',
          network: '<Link#6>',
          'received-bytes': 1,
          'sent-bytes': 2,
        },
        '[Rede\u0007Local] (igc6) / 02:00:5e:00:53:07': {
          name: 'igc6',
          network: '<Link#7>',
          'received-bytes': 1,
          'sent-bytes': 2,
        },
      },
    });
    expect(parsed.map((item) => [item.device, item.name])).toEqual([
      ['igc0', 'Escritório Principal'],
      ['igc1', long64],
      ['igc2', 'igc2'],
      ['igc3', 'igc3'],
      ['igc4', 'igc4'],
      ['igc5', 'igc5'],
      ['igc6', 'igc6'],
    ]);
    const validSummary = parseSummary({
      version: null,
      uptimeSeconds: 1,
      states: null,
      interfaces: [{ name: long64, device: 'igc1', rxBytes: 1, txBytes: 2 }],
      notRead: [],
    });
    expect(validSummary?.interfaces?.[0]?.name).toBe(long64);
    expect(
      parseSummary({
        version: null,
        uptimeSeconds: 1,
        states: null,
        interfaces: [{ name: '2001:db8::1', device: 'igc1', rxBytes: 1, txBytes: 2 }],
        notRead: [],
      }),
    ).toBeNull();
  });
});

describe('OPNsense answers from a virtual 26.7 firewall', () => {
  it('keeps each link row from the captured answer and drops loopback and pseudo devices', () => {
    expect(parseStatistics(fixture('opnsense/statistics-virtual.json'))).toEqual([
      { name: 'LAN', device: 'em0', rxBytes: 5118, txBytes: 53411 },
      { name: 'WAN', device: 'em1', rxBytes: 132633, txBytes: 288864 },
      { name: 'LAB', device: 'vlan01', rxBytes: 0, txBytes: 42 },
    ]);
  });

  it('reads the product line, the English uptime and the state table', () => {
    const system = fixture('opnsense/system-virtual.json') as {
      information: unknown;
      time: unknown;
      states: unknown;
    };
    expect(parseProductVersion(system.information)).toBe('OPNsense 26.7-amd64');
    expect(parseUptime(system.time)).toBe(2_236);
    expect(parseStates(system.states)).toEqual({ current: 17, limit: 200_500 });
  });

  it('keeps permanent ARP rows and an empty host name as unknown', () => {
    expect(parseArp(fixture('opnsense/arp-virtual.json'))).toEqual([
      { mac: '02:00:5e:00:53:02', address: '192.0.2.10', hostname: null },
      { mac: '02:00:5e:00:53:01', address: '198.51.100.15', hostname: null },
      { mac: '02:00:5e:00:53:30', address: '198.51.100.2', hostname: null },
      { mac: '02:00:5e:00:53:02', address: '192.0.2.1', hostname: null },
    ]);
  });

  it('drops a zoned IPv6 address and keeps the others', () => {
    expect(parseNdp(fixture('opnsense/ndp-virtual.json'))).toEqual([
      { mac: '02:00:5e:00:53:02', address: '2001:db8:1::1', hostname: null },
      { mac: '02:00:5e:00:53:21', address: null, hostname: null },
      { mac: '02:00:5e:00:53:02', address: null, hostname: null },
      { mac: '02:00:5e:00:53:31', address: null, hostname: null },
      { mac: '02:00:5e:00:53:01', address: '2001:db8:2::1', hostname: null },
      { mac: '02:00:5e:00:53:01', address: null, hostname: null },
    ]);
  });

  it('keeps an active lease, including a trailing dot on a v6 host name', () => {
    expect(parseLeases(fixture('opnsense/leases4-virtual.json'))).toEqual([
      {
        mac: '02:00:5e:00:53:21',
        duid: null,
        address: '192.0.2.100',
        hostname: 'synthetic-client',
      },
    ]);
    const v6 = parseLeases(fixture('opnsense/leases6-virtual.json'));
    expect(v6.map((lease) => lease.hostname)).toEqual([
      'synthetic-client.',
      'synthetic-client.',
      'synthetic-client.',
    ]);
    expect(v6.map((lease) => lease.address)).toEqual([
      '2001:db8:1::100',
      '2001:db8:1::101',
      '2001:db8:1::102',
    ]);
    expect(v6.every((lease) => lease.mac === null && lease.duid)).toBe(true);
    expect(parseLeases(fixture('opnsense/leases-empty-virtual.json'))).toEqual([]);
  });
});

describe('OPNsense connection help', () => {
  it('asks for the signing CA or a self-signed certificate', () => {
    const url = opnsenseDefinition.fields.find((field) => field.key === 'url');
    const help = url && 'help' in url ? url.help : null;
    expect(help).toBe(en['integration.opnsense.url.help']);
    expect(help).toContain('Attach the CA that signed it');
    expect(help).toContain('or the certificate itself when it is self-signed');
  });
});
