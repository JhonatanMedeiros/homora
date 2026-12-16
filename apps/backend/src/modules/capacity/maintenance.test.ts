import type { DatabaseSync } from 'node:sqlite';
import { expect, it } from 'vitest';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { createCapacityStore } from './storage/store.js';
import { deviceCapacity } from './device.js';

function configuredStore(sqlite: DatabaseSync, monitorId: number, duration: number) {
  const store = createCapacityStore(sqlite);
  store.register({
    id: 'series',
    sourceKind: 'agent',
    sourceId: 'agent',
    resourceKey: 'host',
    resourceName: 'Synthetic memory',
    metric: 'memory',
    unit: 'bytes',
    generation: 1,
    intervalMs: 60_000,
    createdAt: 0,
  });
  sqlite
    .prepare("UPDATE capacity_series SET maintenance_service_id=? WHERE id='series'")
    .run(monitorId);
  store.configure(
    'series',
    {
      attention: 80,
      critical: 90,
      attentionRecovery: 75,
      criticalRecovery: 85,
      enterMs: duration,
      recoverMs: duration,
      intervalMs: 60_000,
    },
    0,
  );
  return store;
}

it('suppresses transitions during linked maintenance and restarts sustained timers afterwards', () => {
  const database = createDatabase(':memory:');
  try {
    const sqlite = getSqliteHandle(database.db);
    sqlite.exec(
      "INSERT INTO monitors(id,name) VALUES(5,'Synthetic monitor'); INSERT INTO service_maintenance(id,service_id,starts_at,ends_at) VALUES(1,5,90000,240000),(2,5,330000,480000)",
    );
    const store = configuredStore(sqlite, 5, 60_000);
    const observe = (at: number, used: number) =>
      store.observe('series', { observedAt: at, receivedAt: at, used, total: 100 });
    observe(60_000, 95);
    observe(120_000, 95);
    observe(180_000, 95);
    expect(sqlite.prepare('SELECT count(*) AS n FROM capacity_incidents').get()).toEqual({ n: 0 });
    expect(
      sqlite.prepare('SELECT previous_severity,severity FROM capacity_maintenance_events').all(),
    ).toEqual([{ previous_severity: 'normal', severity: 'critical' }]);
    observe(240_000, 95);
    expect(sqlite.prepare('SELECT count(*) AS n FROM capacity_incidents').get()).toEqual({ n: 0 });
    observe(300_000, 95);
    observe(360_000, 50);
    observe(420_000, 50);
    expect(sqlite.prepare('SELECT severity,ended_at FROM capacity_incidents').get()).toEqual({
      severity: 'critical',
      ended_at: null,
    });
    observe(480_000, 50);
    expect(sqlite.prepare('SELECT ended_at FROM capacity_incidents').get()).toEqual({
      ended_at: null,
    });
    observe(540_000, 50);
    expect(sqlite.prepare('SELECT ended_at,disposition FROM capacity_incidents').get()).toEqual({
      ended_at: 540_000,
      disposition: 'recovered',
    });
  } finally {
    database.close();
  }
});

it('keeps a missing maintenance binding suppressed instead of silently reactivating alerts', () => {
  const database = createDatabase(':memory:');
  try {
    const sqlite = getSqliteHandle(database.db);
    const store = configuredStore(sqlite, 999, 0);
    store.observe('series', { observedAt: 60_000, receivedAt: 60_000, used: 95, total: 100 });
    expect(sqlite.prepare('SELECT count(*) AS n FROM capacity_incidents').get()).toEqual({ n: 0 });
    expect(
      sqlite.prepare('SELECT window_id,severity FROM capacity_maintenance_events').get(),
    ).toEqual({ window_id: 0, severity: 'critical' });
    expect(deviceCapacity(sqlite, 60_000).items[0]?.maintenance).toBe('missing');
  } finally {
    database.close();
  }
});

it('defers pending notifications during maintenance and while the bound monitor is missing', async () => {
  const { createCapacityDeliveryWorker } = await import('./collection/delivery.js');
  const database = createDatabase(':memory:');
  try {
    const sqlite = getSqliteHandle(database.db);
    sqlite.exec(`INSERT INTO monitors(id,name) VALUES(5,'Synthetic monitor');
      INSERT INTO service_maintenance(id,service_id,starts_at,ends_at) VALUES(1,5,90000,240000);
      INSERT INTO notification_channels(id,name,type,secret,created_at) VALUES(1,'Test','webhook','sealed','2026-01-01')`);
    const store = configuredStore(sqlite, 5, 0);
    store.observe('series', { observedAt: 60_000, receivedAt: 60_000, used: 95, total: 100 });
    let now = 120_000;
    const sent: string[] = [];
    const worker = createCapacityDeliveryWorker(
      sqlite,
      (_channel, event) => {
        sent.push(event.event);
        return Promise.resolve('delivered');
      },
      () => now,
    );
    await worker.tick();
    expect(sent).toEqual([]);
    now = 240_000;
    sqlite.exec('DELETE FROM monitors WHERE id=5');
    await worker.tick();
    expect(sent).toEqual([]);
    sqlite.exec("UPDATE capacity_series SET maintenance_service_id=NULL WHERE id='series'");
    await worker.tick();
    expect(sent).toEqual(['capacity-critical']);
    await worker.stop();
  } finally {
    database.close();
  }
});
