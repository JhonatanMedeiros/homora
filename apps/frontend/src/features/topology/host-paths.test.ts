import { expect, it } from 'vitest';
import type { Service } from '@homora/shared';
import { hostPaths } from './host-paths';
import type { HostInventories } from './hosts';

const linked = (id: number, vmid: number, node = 'pve') =>
  ({ id, host: { connectionId: 1, node, vmid, type: 'qemu' } }) as Service;

const inventories: HostInventories = {
  1: {
    status: 'ready',
    nodes: [
      { name: 'pve', status: 'online' },
      { name: 'spare', status: 'offline' },
    ],
    guests: [{ node: 'pve', vmid: 100, type: 'qemu', name: 'media', status: 'stopped' }],
  },
};

it('draws a path only from what a readable inventory says', () => {
  const services = [linked(1, 100), linked(2, 999), linked(3, 200, 'spare'), { id: 4 } as Service];
  const paths = hostPaths(services, [{ id: 1 }], inventories);
  expect([...paths.keys()]).toEqual([1, 3]);
  expect(paths.get(1)).toMatchObject({
    nodeStatus: 'online',
    guest: { name: 'media', status: 'stopped' },
  });
  // An offline node is still a fact when its guests are no longer listed.
  expect(paths.get(3)).toEqual({ connectionId: 1, node: 'spare', nodeStatus: 'offline' });
});

it('has no path without Proxmox or with an unreadable inventory', () => {
  expect(hostPaths([linked(1, 100)], [], inventories).size).toBe(0);
  expect(hostPaths([linked(1, 100)], [{ id: 1 }], { 1: { status: 'error' } }).size).toBe(0);
});
