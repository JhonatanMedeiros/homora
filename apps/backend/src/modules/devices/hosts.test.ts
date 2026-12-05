import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import type { DockerSourceStatus, DockerStateReading } from '@homora/widgets';
import { createDeviceHosts, type DeviceHostSources } from './hosts.js';

const example: unknown = JSON.parse(
  readFileSync(
    new URL('../../../../../packages/device-contract/fixtures/hosts.json', import.meta.url),
    'utf8',
  ),
);
const GIB = 1024 ** 3;
const log = { warn: vi.fn<(bindings?: unknown, message?: string) => void>() };

const reading = (
  name: string,
  status: DockerSourceStatus,
  items: DockerStateReading['attention']['items'] = [],
): DockerStateReading => ({
  generatedAt: 0,
  source: { name, status, readAt: null },
  sources: ['', 'edge'],
  counts: null,
  attention: { items, total: items.length },
  inactive: { items: [], total: 0 },
  truncated: false,
  incomplete: false,
});

const guest = (vmid: number, name: string, status: string) => ({
  vmid,
  name,
  type: 'qemu' as const,
  node: 'node-01',
  status,
});

const sources: DeviceHostSources = {
  listConnections: async () => [
    { id: 1, name: 'Virtualization', type: 'proxmox' },
    { id: 2, name: 'Deploys', type: 'coolify' },
  ],
  inventory: async () => ({
    data: {
      nodes: [
        {
          name: 'node-01',
          status: 'online',
          metrics: {
            cpu: 0.34,
            memory: { used: 21 * GIB, total: 32 * GIB },
            disk: { used: 570 * GIB, total: 1000 * GIB },
          },
        },
        { name: 'node-02', status: 'offline' },
      ],
      // Only the stopped guest that a card runs on is expected to be up.
      guests: [
        guest(100, 'files-vm', 'stopped'),
        guest(101, 'spare', 'stopped'),
        guest(102, 'media', 'running'),
      ],
    },
  }),
  links: () =>
    new Map([
      [7, { connectionId: 1, node: 'node-01', vmid: 100, type: 'qemu' }],
      [8, { connectionId: 1, node: 'node-01', vmid: 102, type: 'qemu' }],
    ]),
  dockerEnabled: () => true,
  readDocker: async (name) =>
    name === ''
      ? reading('', 'current', [{ id: 'a', name: 'indexer', state: 'restarting' }])
      : reading(name, 'stale', [{ id: 'b', name: 'old', state: 'dead' }]),
};

describe('device hosts', () => {
  const now = Date.UTC(2026, 0, 1, 10);

  it('answers exactly the example of the contract', async () => {
    expect(await createDeviceHosts(sources, log).read(now)).toEqual(example);
  });

  it('reports a source it cannot read instead of an empty, healthy one', async () => {
    const hosts = createDeviceHosts(
      {
        ...sources,
        inventory: () => new Promise(() => {}),
        readDocker: async () => {
          throw new Error('socket');
        },
      },
      log,
      5,
    );
    expect(await hosts.read(now)).toMatchObject({
      hosts: [],
      attention: [],
      problems: [
        { name: 'Virtualization', kind: 'hosts', condition: 'unavailable' },
        { name: '', kind: 'docker', condition: 'unavailable' },
      ],
    });
  });

  it('offers the section only with a source, and reads no container state while all are off', async () => {
    const readDocker = vi.fn<DeviceHostSources['readDocker']>(sources.readDocker);
    const none = createDeviceHosts(
      {
        ...sources,
        listConnections: async () => [{ id: 2, name: 'Deploys', type: 'coolify' }],
        dockerEnabled: () => false,
        readDocker,
      },
      log,
    );
    expect(await none.available()).toBe(false);
    expect(await none.read(now)).toMatchObject({ hosts: [], attention: [], problems: [] });
    expect(readDocker).not.toHaveBeenCalled();
    expect(await createDeviceHosts(sources, log).available()).toBe(true);
  });
});
