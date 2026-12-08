import { expect, it } from 'vitest';
import { inventoryReading } from './inventory.js';

it('returns explicitly scoped node and guest metrics without inventing guest disk usage', () => {
  const data = {
    nodes: [
      { name: 'pve', status: 'online', metrics: { cpu: 0.25, disk: { used: 1, total: 10 } } },
    ],
    guests: [
      {
        vmid: 101,
        type: 'qemu',
        status: 'running',
        metrics: { memory: { used: 2, total: 4 }, disk: { used: 1, total: 10 } },
      },
    ],
  };
  expect(inventoryReading(data, 'node:pve', 'cpu')).toEqual({ used: 0.25, total: 1 });
  expect(inventoryReading(data, 'guest:qemu:101', 'memory')).toEqual({ used: 2, total: 4 });
  expect(inventoryReading(data, 'guest:qemu:101', 'disk')).toBeNull();
  expect(
    inventoryReading(
      { ...data, nodes: [{ ...data.nodes[0], status: 'offline' }] },
      'node:pve',
      'cpu',
    ),
  ).toBeNull();
  expect(
    inventoryReading(
      { ...data, guests: [...data.guests, data.guests[0]] },
      'guest:qemu:101',
      'memory',
    ),
  ).toBeNull();
  expect(inventoryReading({}, 'node:pve', 'cpu')).toBeNull();
});
