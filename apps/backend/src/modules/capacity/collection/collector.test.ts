import { expect, it } from 'vitest';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { createCapacityStore } from '../storage/store.js';
import { createCapacityCollector } from './collector.js';

type InventoryStatus = { now: number; available: boolean; calls: number };
function inventoryReader(status: InventoryStatus) {
  return (id: number) => {
    expect(id).toBe(1);
    status.calls++;
    if (!status.available) return Promise.reject(new Error('offline'));
    return Promise.resolve({
      checkedAt: new Date(status.now).toISOString(),
      data: {
        nodes: [
          {
            name: 'pve',
            status: 'online',
            metrics: { cpu: 0.5, memory: { used: 95, total: 100 } },
          },
        ],
        guests: [],
      },
    });
  };
}

const base = {
  sourceKind: 'integration-host',
  sourceId: '1',
  resourceKey: 'node:pve',
  resourceName: 'PVE',
  generation: 1,
  intervalMs: 60_000,
  createdAt: 0,
};

it('polls only selected sources, shares each inventory read and breaks streaks on failure', async () => {
  const database = createDatabase(':memory:');
  try {
    const sqlite = getSqliteHandle(database.db);
    sqlite.exec("INSERT INTO integration_instances(id,type,name) VALUES(1,'proxmox','Lab')");
    const store = createCapacityStore(sqlite);

    store.register({ ...base, id: 'cpu', metric: 'cpu', unit: 'fraction' });
    store.register({ ...base, id: 'mem', metric: 'memory', unit: 'bytes' });
    store.configure(
      'mem',
      {
        attention: 80,
        critical: 90,
        attentionRecovery: 75,
        criticalRecovery: 85,
        enterMs: 120_000,
        recoverMs: 120_000,
        intervalMs: 60_000,
      },
      0,
    );
    const status = { now: 60_000, available: true, calls: 0 };
    const collector = createCapacityCollector(sqlite, inventoryReader(status), () => status.now);
    await collector.tick();
    expect(status.calls).toBe(1);
    status.available = false;
    status.now += 60_000;
    await collector.tick();
    status.available = true;
    status.now += 60_000;
    await collector.tick();
    expect(sqlite.prepare('SELECT COUNT(*) AS n FROM capacity_incidents').get()).toEqual({ n: 0 });
    status.now += 60_000;
    await collector.tick();
    status.now += 60_000;
    await collector.tick();
    expect(sqlite.prepare('SELECT severity FROM capacity_incidents').get()).toEqual({
      severity: 'critical',
    });
    expect(store.history('cpu', 0, status.now)).toHaveLength(4);
    collector.stop();
    await collector.tick();
    expect(status.calls).toBe(5);
  } finally {
    database.close();
  }
});

it('bounds concurrent host inventory reads while allowing independent sources to progress', async () => {
  const database = createDatabase(':memory:');
  try {
    const sqlite = getSqliteHandle(database.db);
    const store = createCapacityStore(sqlite);
    for (let i = 1; i <= 6; i++) {
      sqlite
        .prepare("INSERT INTO integration_instances(id,type,name) VALUES(?,'proxmox',?)")
        .run(i, `Synthetic ${i}`);
      store.register({
        id: `series-${i}`,
        sourceKind: 'integration-host',
        sourceId: String(i),
        resourceKey: 'node:test',
        resourceName: 'Synthetic host',
        metric: 'memory',
        unit: 'bytes',
        generation: 1,
        intervalMs: 60_000,
        createdAt: 0,
      });
    }
    const release: (() => void)[] = [];
    let started = 0;
    let active = 0;
    let maximum = 0;
    const collector = createCapacityCollector(
      sqlite,
      async () => {
        started++;
        active++;
        maximum = Math.max(maximum, active);
        await holdFirstFour(started, release);
        active--;
        return null;
      },
      () => 60_000,
    );
    const done = collector.tick();
    expect(started).toBe(4);
    for (const finish of release) finish();
    await done;
    expect(started).toBe(6);
    expect(maximum).toBe(4);
    collector.stop();
  } finally {
    database.close();
  }
});

function holdFirstFour(started: number, release: (() => void)[]) {
  return started <= 4
    ? new Promise<void>((resolve) => {
        release.push(resolve);
      })
    : Promise.resolve();
}
