import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  devicePairing,
  isOpenableUrl,
  deviceServicePath,
  parseDeviceServiceDetail,
  parseDeviceHosts,
  parseDeviceIncidents,
  parseDeviceStatus,
  readDevicePairing,
  type DeviceHosts,
  type DeviceIncidents,
  type DeviceServiceDetail,
  type DeviceStatus,
} from './index.js';

const fixture = (name: string): unknown =>
  JSON.parse(readFileSync(new URL(`../fixtures/${name}.json`, import.meta.url), 'utf8'));
const current = () => fixture('status') as DeviceStatus;

describe('device status contract', () => {
  it('reads the answer of the current server unchanged', () => {
    expect(parseDeviceStatus(current())).toEqual(current());
  });

  it('reads the answer of an older server, with nothing in the later fields', () => {
    const status = parseDeviceStatus(fixture('status-v0.8'));
    expect(status).toMatchObject({ features: [], groups: [], summary: { degraded: 0 } });
    expect(status?.services[0]).toMatchObject({
      name: 'Files',
      status: 'unavailable',
      degraded: false,
      groupId: null,
      pinned: false,
      icon: '',
      url: null,
      links: [],
    });
  });

  it('drops addresses an app must not open and features it does not know', () => {
    const answer = current();
    const status = parseDeviceStatus({
      ...answer,
      features: ['cards', 'actions'],
      groups: [{ id: 'x' }, ...answer.groups],
      services: [
        {
          ...answer.services[0],
          url: 'javascript:alert(1)',
          links: [
            { name: 'a', url: 'https://user:secret@example.com/' },
            { name: 'b', url: 'https://example.com/' },
          ],
        },
      ],
    });
    expect(status?.features).toEqual(['cards']);
    expect(status?.groups).toEqual(answer.groups);
    expect(status?.services[0]).toMatchObject({
      url: null,
      links: [{ name: 'b', type: null, url: 'https://example.com/' }],
    });
  });

  it('keeps the mark of a partial list, and leaves it out of a complete one', () => {
    expect(parseDeviceStatus({ ...current(), servicesTruncated: true })?.servicesTruncated).toBe(
      true,
    );
    expect(parseDeviceStatus(current())).not.toHaveProperty('servicesTruncated');
  });

  it('refuses what is not the contract', () => {
    const answer = current();
    for (const value of [
      null,
      'text',
      { ...answer, version: 2 },
      { ...answer, summary: {} },
      { ...answer, services: [{ ...answer.services[0], status: 'degraded' }] },
      { ...answer, services: [{ id: 1 }] },
    ])
      expect(parseDeviceStatus(value)).toBeNull();
  });

  it('opens only web addresses without credentials', () => {
    expect(isOpenableUrl('http://nas.local:8080/path?x=1')).toBe(true);
    for (const value of ['ftp://example.com', 'intent://x', 'https://a:b@example.com', '', 1])
      expect(isOpenableUrl(value)).toBe(false);
  });
});

const serviceDetail = () => fixture('service-detail') as DeviceServiceDetail;

describe('service detail contract', () => {
  it('reads the answer of the current server unchanged', () => {
    expect(parseDeviceServiceDetail(serviceDetail())).toEqual(serviceDetail());
    expect(deviceServicePath(7, '30d')).toBe('/api/device/services/7?range=30d');
  });

  it('reads what it cannot understand as unknown, never as healthy', () => {
    const detail = parseDeviceServiceDetail({
      ...serviceDetail(),
      uptimePct: 'x',
      latency: null,
      slots: [{ status: 'great' }, null],
      incidents: [{ id: 'x' }],
    });
    expect(detail).toMatchObject({
      uptimePct: null,
      latency: { p50Ms: null, p95Ms: null },
      slots: [
        { status: 'unknown', latencyMs: null },
        { status: 'unknown', latencyMs: null },
      ],
      incidents: [],
    });
  });

  it('refuses what is not the contract', () => {
    for (const value of [
      null,
      { ...serviceDetail(), range: '1y' },
      { ...serviceDetail(), slots: null },
    ])
      expect(parseDeviceServiceDetail(value)).toBeNull();
  });
});

const incidents = () => fixture('incidents') as DeviceIncidents;

describe('incidents contract', () => {
  it('accepts an additive acknowledgement projection and ignores malformed aggregates', () => {
    const value = {
      ...incidents(),
      alertSummary: { open: 2, acknowledged: 1 },
      incidents: incidents().incidents.map((incident) =>
        Object.assign({}, incident, { acknowledged: true }),
      ),
    };
    expect(parseDeviceIncidents(value)).toEqual(value);
    const invalid = parseDeviceIncidents({ ...value, alertSummary: { open: 1, acknowledged: 2 } });
    expect(invalid?.alertSummary).toBeUndefined();
    expect(parseDeviceIncidents(incidents())?.alertSummary).toBeUndefined();
  });

  it('reads the answer of the current server unchanged', () => {
    expect(parseDeviceIncidents(incidents())).toEqual(incidents());
  });

  it('drops entries it cannot read, but never a whole missing list', () => {
    expect(
      parseDeviceIncidents({ ...incidents(), incidents: [{ id: 1 }], maintenance: [null] }),
    ).toMatchObject({ incidents: [], maintenance: [] });
    for (const value of [
      { ...incidents(), incidents: undefined },
      { ...incidents(), maintenance: undefined },
      { ...incidents(), version: 2 },
    ])
      expect(parseDeviceIncidents(value)).toBeNull();
  });
});

describe('pairing code', () => {
  const token = `hmd_${'a'.repeat(32)}`;

  it('keeps its format', () => {
    const text = devicePairing('https://homora.example.com', token);
    expect(text).toBe(`{"homora":1,"url":"https://homora.example.com","token":"${token}"}`);
    expect(readDevicePairing(text)).toEqual({ url: 'https://homora.example.com', token });
  });

  it('refuses other texts and later versions', () => {
    for (const text of [
      '',
      'null',
      'https://homora.example.com',
      JSON.stringify({ homora: 2, url: 'https://x.example.com', token }),
      JSON.stringify({ homora: 1, url: 1, token }),
      devicePairing('https://homora.example.com', 'hmd_short'),
    ])
      expect(readDevicePairing(text)).toBeNull();
  });
});

const hosts = () => fixture('hosts') as DeviceHosts;

describe('device hosts contract', () => {
  it('reads the answer of the current server unchanged', () => {
    expect(parseDeviceHosts(hosts())).toEqual(hosts());
  });

  it('never reads a missing list as everything being fine', () => {
    for (const list of ['hosts', 'attention', 'problems'])
      expect(parseDeviceHosts({ ...hosts(), [list]: undefined })).toBeNull();
    expect(parseDeviceHosts({ ...hosts(), version: 2 })).toBeNull();
  });

  it('drops what it does not understand, and reports no load rather than a wrong one', () => {
    const answer = hosts();
    const parsed = parseDeviceHosts({
      ...answer,
      hosts: [{ ...answer.hosts[0], cpu: 4, memory: { used: 1, total: 0 } }, { name: 'x' }],
      attention: [{ ...answer.attention[0], state: 'paused' }],
      problems: [{ ...answer.problems[0], condition: 'fine' }],
    });
    expect(parsed?.hosts).toEqual([{ ...answer.hosts[0], cpu: null, memory: null }]);
    expect([parsed?.attention, parsed?.problems]).toEqual([[], []]);
  });
});

it('accepts optional bounded capacity while older answers remain readable', () => {
  const base = current();
  const item = {
    id: 'd7fe67be-c101-4358-9e02-8b5a30a49c0d',
    name: 'Server',
    metric: 'disk',
    freshness: 'unavailable',
    severity: 'critical',
    percent: 93,
    observedAt: '2026-01-01T00:00:00.000Z',
  };
  const parsed = parseDeviceStatus({
    ...base,
    features: [...base.features, 'capacity'],
    capacity: { items: [item], truncated: false },
  });
  expect(parsed?.capacity).toEqual({ items: [item], truncated: false });
  expect(
    parseDeviceStatus({
      ...base,
      capacity: { items: [{ ...item, maintenance: 'active' }], truncated: false },
    })?.capacity?.items[0]?.maintenance,
  ).toBe('active');
  expect(parseDeviceStatus(base)?.capacity).toBeUndefined();
  expect(
    parseDeviceStatus({
      ...base,
      capacity: { items: [{ ...item, percent: -1 }], truncated: false },
    })?.capacity,
  ).toBeUndefined();
});

it('reads an optional heartbeat summary without exposing extra fields', () => {
  const status = parseDeviceStatus({
    ...current(),
    features: ['heartbeats'],
    heartbeatsTruncated: false,
    heartbeats: [
      {
        id: 9,
        serviceId: 1,
        name: 'Backup',
        status: 'unavailable',
        maintenance: false,
        lastCheckedAt: null,
        manuallyResolved: true,
        token: 'never-returned',
        message: 'private',
      },
    ],
  });
  expect(status?.heartbeats).toEqual([
    {
      id: 9,
      serviceId: 1,
      name: 'Backup',
      status: 'unavailable',
      maintenance: false,
      lastCheckedAt: null,
      manuallyResolved: true,
    },
  ]);
  expect(status?.features).toContain('heartbeats');
  expect(parseDeviceStatus(fixture('status-v0.8'))?.heartbeats).toBeUndefined();
});

const networkLink = () => current().network!.links[0]!;
const readWithNetwork = (network: unknown) => parseDeviceStatus({ ...current(), network });

describe('network summary', () => {
  it('is absent on an older server, and empty when no reference was marked', () => {
    expect(parseDeviceStatus(fixture('status-v0.8'))).not.toHaveProperty('network');
    expect(readWithNetwork({ links: [] })?.network).toEqual({ links: [] });
  });

  it('reads a state it does not know as unknown, and keeps no extra field', () => {
    const status = readWithNetwork({
      links: [{ ...networkLink(), state: 'superb', name: 'router', address: 'x' }],
    });
    expect(status?.network?.links).toEqual([{ ...networkLink(), state: 'unknown' }]);
  });

  it('drops a summary it cannot read whole, without losing the status', () => {
    for (const network of [
      null,
      {},
      { links: [networkLink(), { ...networkLink(), kind: 'orbital' }] },
      { links: [{ ...networkLink(), answering: networkLink().total + 1 }] },
      { links: [{ ...networkLink(), total: -1 }] },
      { links: [{ ...networkLink(), checkedAt: 'soon' }] },
      { links: [networkLink(), networkLink(), networkLink()] },
      { links: [networkLink(), networkLink()] },
    ]) {
      const status = readWithNetwork(network);
      expect(status?.services).toHaveLength(current().services.length);
      expect(status).not.toHaveProperty('network');
    }
  });
});
