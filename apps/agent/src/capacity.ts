import { statfs } from 'node:fs/promises';
import { cpus, freemem, totalmem } from 'node:os';

export type CapacityMount = { key: string; path: string };
export type CpuCounter = { idle: number; total: number };
export type LocalCapacityReading = {
  key: string;
  metric: 'cpu' | 'memory' | 'disk';
  used: number;
  total: number;
};
type Sources = {
  cpu: () => CpuCounter[];
  memory: () => { free: number; total: number };
  filesystem: (path: string) => Promise<{ blocks: number; available: number; blockSize: number }>;
};
const sources: Sources = {
  cpu: () =>
    cpus().map(({ times }) => ({
      idle: times.idle,
      total: times.user + times.nice + times.sys + times.idle + times.irq,
    })),
  memory: () => ({ free: freemem(), total: totalmem() }),
  async filesystem(path) {
    const info = await statfs(path);
    return { blocks: info.blocks, available: info.bavail, blockSize: info.bsize };
  },
};
const valid = (value: number) => Number.isFinite(value) && value >= 0;

function cpuReading(
  current: CpuCounter[],
  previous: CpuCounter[] | undefined,
): LocalCapacityReading[] {
  if (
    !previous ||
    current.length === 0 ||
    current.length !== previous.length ||
    current.some(
      (c, i) =>
        !valid(c.total) ||
        !valid(c.idle) ||
        c.total < previous[i]!.total ||
        c.idle < previous[i]!.idle,
    )
  )
    return [];
  const total = current.reduce((sum, c, i) => sum + c.total - previous[i]!.total, 0);
  const idle = current.reduce((sum, c, i) => sum + c.idle - previous[i]!.idle, 0);
  return total > 0 && idle <= total
    ? [{ key: 'host', metric: 'cpu', used: total - idle, total }]
    : [];
}
function memoryReading(memory: ReturnType<Sources['memory']>): LocalCapacityReading[] {
  return valid(memory.free) &&
    valid(memory.total) &&
    memory.total > 0 &&
    memory.free <= memory.total
    ? [{ key: 'host', metric: 'memory', used: memory.total - memory.free, total: memory.total }]
    : [];
}
async function diskReading(mount: CapacityMount, io: Sources): Promise<LocalCapacityReading[]> {
  try {
    const fs = await io.filesystem(mount.path);
    const total = fs.blocks * fs.blockSize;
    const free = fs.available * fs.blockSize;
    return valid(total) && valid(free) && total > 0 && free <= total
      ? [{ key: mount.key, metric: 'disk', used: total - free, total }]
      : [];
  } catch {
    return [];
  }
}
/** Reads only explicitly selected paths. Missing or invalid metrics are omitted, not set to zero. */
export function createLocalCapacityCollector(
  mounts: readonly CapacityMount[],
  io: Sources = sources,
) {
  if (
    mounts.length > 16 ||
    new Set(mounts.map((mount) => mount.key)).size !== mounts.length ||
    mounts.some(
      ({ key, path }) =>
        !/^[a-z0-9][a-z0-9_-]{0,63}$/u.test(key) ||
        !path.startsWith('/') ||
        path.length > 1024 ||
        path.includes('\0'),
    )
  )
    throw new Error('Invalid capacity mounts');
  let previous: CpuCounter[] | undefined;
  return async (): Promise<LocalCapacityReading[]> => {
    const current = io.cpu();
    const cpu = cpuReading(current, previous);
    previous = current.map(({ idle, total }) => ({ idle, total }));
    const disks = await Promise.all(mounts.map((mount) => diskReading(mount, io)));
    return [...cpu, ...memoryReading(io.memory()), ...disks.flat()];
  };
}
