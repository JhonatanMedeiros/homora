import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEVICE_STATUS_MAX_BYTES, type DeviceStatus } from '@homora/device-contract';
import { deviceAddress, deviceStatus, type DeviceStatusSources } from './status.js';

const example = JSON.parse(
  readFileSync(
    new URL('../../../../../packages/device-contract/fixtures/status.json', import.meta.url),
    'utf8',
  ),
) as DeviceStatus;
const checked = '2026-01-01T00:00:00.000Z';

const card = (id: number, name: string, category: string, position: number, icon: string) => ({
  id,
  name,
  category,
  position,
  icon,
  url: `https://${name.toLowerCase()}.example.com`,
  links: [],
});

const sources: DeviceStatusSources = {
  hosts: true,
  services: [
    {
      ...card(1, 'Media', 'Media', 0, 'brand:jellyfin'),
      links: [{ name: '', url: 'http://192.168.1.10:8096', type: { name: 'LAN' } }],
    },
    {
      ...card(2, 'Files', 'Storage', 0, 'lucide:folder'),
      url: 'https://admin:secret@files.example.com',
    },
    card(3, 'Photos', 'Media', 1, '📷'),
    card(4, 'Backup', 'Storage', 1, ''),
  ],
  groups: [
    { id: 2, name: 'Media', position: 0, pageId: 20 },
    { id: 1, name: 'Storage', position: 5, pageId: 10 },
    { id: 3, name: 'Empty', position: 1, pageId: 10 },
  ],
  pages: [{ id: 10 }, { id: 20 }],
  states: {
    1: { status: 'available', lastAttempt: checked, latencyMs: 12 },
    2: { status: 'unavailable', lastAttempt: checked, latencyMs: 900, httpStatus: 500 },
    3: { status: 'available', lastAttempt: checked, latencyMs: 1500 },
    4: { status: 'unknown', lastAttempt: null, reason: 'maintenance' },
  },
  incidents: { 2: { startedAt: Date.UTC(2025, 11, 31) }, 4: { startedAt: 0 } },
  settings: new Map([
    [1, { degradedLatencyMs: 800 }],
    [3, { degradedLatencyMs: 800 }],
  ]),
  pins: { ids: new Set([1]), order: [1] },
  network: {
    links: [
      {
        kind: 'external',
        state: 'attention',
        total: 2,
        answering: 1,
        checkedAt: checked,
        downSince: null,
        stale: false,
      },
      {
        kind: 'local',
        state: 'down',
        total: 1,
        answering: 0,
        checkedAt: checked,
        downSince: '2025-12-31T00:00:00.000Z',
        stale: false,
      },
    ],
  },
};

describe('device status', () => {
  // The phone and watch tests read the same file.
  it('answers exactly the example of the contract', () => {
    expect(deviceStatus(sources, Date.UTC(2026, 0, 1))).toEqual(example);
  });

  it('reports a card that was never checked, without a group row, as unknown', () => {
    const status = deviceStatus({
      ...sources,
      services: [card(9, 'New', 'Lost', 0, '')],
      states: {},
    });
    expect(status.services[0]).toMatchObject({
      status: 'unknown',
      lastCheckedAt: null,
      groupId: null,
    });
    expect(status.groups).toEqual([]);
  });

  it('sends only web addresses, without user or password', () => {
    expect(deviceAddress('https://a:b@example.com/x?y=1')).toBe('https://example.com/x?y=1');
    for (const value of ['ftp://example.com', 'javascript:alert(1)', 'not an address', ''])
      expect(deviceAddress(value)).toBeNull();
    const [service] = deviceStatus({
      ...sources,
      services: [
        {
          ...card(1, 'Media', 'Media', 0, 'https://u:p@icons.example.com/a.png'),
          links: [{ name: 'Share', url: 'smb://nas/share', type: null }],
        },
      ],
    }).services;
    expect(service).toMatchObject({ icon: 'https://icons.example.com/a.png', links: [] });
  });

  it('leaves out optional data, keeping every service, when the answer is too large', () => {
    const path = 'x'.repeat(2000);
    const many = Array.from({ length: 100 }, (_, index) => ({
      ...card(index + 1, `Service${index}`, 'Media', index, 'lucide:server'),
      links: Array.from({ length: 10 }, () => ({
        name: '',
        url: `https://example.com/${path}`,
        type: null,
      })),
    }));
    const status = deviceStatus({ ...sources, services: many });
    expect(Buffer.byteLength(JSON.stringify(status))).toBeLessThanOrEqual(DEVICE_STATUS_MAX_BYTES);
    expect(status.services).toHaveLength(100);
    // Dropping the links is enough here, so the cards keep their icon and address.
    expect(status.services[0]).toMatchObject({ links: [], icon: 'lucide:server' });
    expect(status.services[0]?.url).not.toBeNull();
  });

  it('marks the list as partial instead of sending more than a device accepts', () => {
    // Multibyte names, so a character count would underestimate the bytes.
    const many = Array.from({ length: 4000 }, (_, index) =>
      card(index + 1, `Serviço-${index}-${'ã'.repeat(120)}`, 'Media', index, ''),
    );
    const status = deviceStatus({ ...sources, services: many });
    expect(Buffer.byteLength(JSON.stringify(status))).toBeLessThanOrEqual(DEVICE_STATUS_MAX_BYTES);
    expect(status.servicesTruncated).toBe(true);
    expect(status.services.length).toBeLessThan(4000);
    // The counts still describe everything, and what is kept is the start of the same order.
    expect(status.summary.total).toBe(4000);
    expect(status.services[0]?.status).toBe('unavailable');
  });

  it('stays within the limit however close the cut falls to it, counting the mark itself', () => {
    // Sliding the group name moves the cut one byte at a time, so some sizes end within the
    // length of `"servicesTruncated":true` of the limit.
    const widths = Array.from({ length: 34 }, (_, step) => step * 11);
    for (const width of widths) {
      const name = `G${'x'.repeat(width)}`;
      const many = Array.from({ length: 4000 }, (_, index) =>
        card(index + 1, `Service-${index}`, name, index, ''),
      );
      const status = deviceStatus({
        ...sources,
        services: many,
        groups: [{ id: 1, name, position: 0, pageId: null }],
      });
      expect(status.servicesTruncated).toBe(true);
      expect(Buffer.byteLength(JSON.stringify(status))).toBeLessThanOrEqual(
        DEVICE_STATUS_MAX_BYTES,
      );
    }
  });

  it('does not mark a list that fits', () => {
    expect(deviceStatus(sources).servicesTruncated).toBeUndefined();
  });
});
