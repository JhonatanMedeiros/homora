import { expect, it } from 'vitest';
import { createLocalCapacityCollector } from './capacity.js';

const filesystem = (path: string) =>
  path === '/missing'
    ? Promise.reject(new Error('unavailable'))
    : Promise.resolve({ blocks: 100, available: 30, blockSize: 4 });

it('measures CPU over two samples, memory and selected mounts, omitting failed mounts', async () => {
  let cpu = { idle: 40, total: 100 };
  const collect = createLocalCapacityCollector(
    [
      { key: 'data', path: '/data' },
      { key: 'missing', path: '/missing' },
    ],
    {
      cpu: () => [cpu],
      memory: () => ({ free: 25, total: 100 }),
      filesystem,
    },
  );
  expect(await collect()).toEqual([
    { key: 'host', metric: 'memory', used: 75, total: 100 },
    { key: 'data', metric: 'disk', used: 280, total: 400 },
  ]);
  cpu = { idle: 60, total: 200 };
  expect(await collect()).toEqual([
    { key: 'host', metric: 'cpu', used: 80, total: 100 },
    { key: 'host', metric: 'memory', used: 75, total: 100 },
    { key: 'data', metric: 'disk', used: 280, total: 400 },
  ]);
  cpu = { idle: 1, total: 2 };
  expect((await collect()).some((reading) => reading.metric === 'cpu')).toBe(false);
});
it('rejects duplicate keys and invalid mount configuration', () => {
  expect(() =>
    createLocalCapacityCollector([
      { key: 'same', path: '/' },
      { key: 'same', path: '/data' },
    ]),
  ).toThrow('Invalid capacity mounts');
  expect(() => createLocalCapacityCollector([{ key: 'data', path: 'relative' }])).toThrow(
    'Invalid capacity mounts',
  );
});
