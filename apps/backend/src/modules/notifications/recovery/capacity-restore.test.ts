import { createDatabase, getSqliteHandle } from '@homora/db';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it, vi } from 'vitest';
import { createCapacityDeliveryWorker } from '../../capacity/collection/delivery.js';
import { createCapacityStore } from '../../capacity/storage/store.js';
import {
  describeAlertRestorePause,
  pauseRestoredAlerts,
  resolveAlertRestorePause,
} from './alert-restore.js';
import { createCapacitySender } from '../capacity-delivery.js';
import type { CapacityNotificationEvent } from '../notification-transitions.js';

type Send = (channelId: number, event: CapacityNotificationEvent) => Promise<'delivered'>;

const writer = { actor: 'user:synthetic', ipAddress: '127.0.0.1' };

type Sqlite = ReturnType<typeof getSqliteHandle>;

/** A critical memory alert on its own series: one pending delivery to the simulated channel. */
function raise(sqlite: Sqlite, id: string, at: number) {
  const store = createCapacityStore(sqlite);
  store.register({
    id,
    sourceKind: 'agent',
    sourceId: 'a',
    resourceKey: id,
    resourceName: id,
    metric: 'memory',
    unit: 'bytes',
    generation: 1,
    intervalMs: 60_000,
    createdAt: 0,
  });
  store.configure(
    id,
    {
      attention: 80,
      critical: 90,
      attentionRecovery: 75,
      criticalRecovery: 85,
      enterMs: 0,
      recoverMs: 0,
      intervalMs: 60_000,
    },
    0,
  );
  store.observe(id, { observedAt: at, receivedAt: at, used: 95, total: 100 });
}
const open = (path: string) => {
  const database = createDatabase(path);
  const sqlite = getSqliteHandle(database.db);
  sqlite.exec(
    "INSERT OR IGNORE INTO notification_channels(id,name,type,secret,created_at) VALUES(1,'Test','webhook','sealed','2026-01-01')",
  );
  return { database, sqlite };
};
const statuses = (sqlite: Sqlite) =>
  sqlite
    .prepare(
      `SELECT s.resource_name AS name, d.status FROM capacity_deliveries d
       JOIN capacity_transitions t ON t.id=d.transition_id
       JOIN capacity_incidents i ON i.id=t.incident_id
       JOIN capacity_series s ON s.id=i.series_id ORDER BY s.resource_name`,
    )
    .all();

/** Backup holds `old`; the instance restores it (paused), then `fresh` is raised. */
const scenario =
  (
    restart: boolean,
    run: (ctx: { sqlite: Sqlite; send: ReturnType<typeof vi.fn<Send>> }) => Promise<void>,
  ) =>
  async () => {
    const directory = mkdtempSync(join(tmpdir(), 'homora-capacity-restore-'));
    const path = join(directory, 'test.sqlite');
    let current = open(path);
    try {
      raise(current.sqlite, 'old', 60_000);
      pauseRestoredAlerts(current.sqlite, 70_000);
      if (restart) {
        current.database.close();
        current = open(path);
      }
      raise(current.sqlite, 'fresh', 80_000);
      await run({ sqlite: current.sqlite, send: vi.fn<Send>(async () => 'delivered') });
    } finally {
      current.database.close();
      rmSync(directory, { recursive: true, force: true });
    }
  };

for (const restart of [false, true]) {
  const label = restart ? 'after a restart' : 'in the same process';

  it(
    `sends no capacity alert while the restore pause lasts ${label}`,
    scenario(restart, async ({ sqlite, send }) => {
      const worker = createCapacityDeliveryWorker(sqlite, send, () => 200_000);
      await worker.tick();
      expect(send).not.toHaveBeenCalled();
      expect(statuses(sqlite)).toEqual([
        { name: 'fresh', status: 'pending' },
        { name: 'old', status: 'pending' },
      ]);
      expect(describeAlertRestorePause(sqlite)).toMatchObject({ pendingCapacity: 1 });
    }),
  );

  it(
    `discard cancels only the restored capacity alert and keeps the new one ${label}`,
    scenario(restart, async ({ sqlite, send }) => {
      expect(resolveAlertRestorePause(sqlite, 'discard', writer, 150_000)).toBe(true);
      expect(statuses(sqlite)).toEqual([
        { name: 'fresh', status: 'pending' },
        { name: 'old', status: 'cancelled' },
      ]);
      await createCapacityDeliveryWorker(sqlite, send, () => 200_000).tick();
      expect(send).toHaveBeenCalledTimes(1);
      expect(send.mock.calls[0]?.[1]).toMatchObject({ service: { name: 'fresh' } });
    }),
  );

  it(
    `resume delivers each restored and new capacity alert once ${label}`,
    scenario(restart, async ({ sqlite, send }) => {
      expect(resolveAlertRestorePause(sqlite, 'resume', writer, 150_000)).toBe(true);
      const worker = createCapacityDeliveryWorker(sqlite, send, () => 200_000);
      await worker.tick();
      await worker.tick();
      expect(send.mock.calls.map(([, event]) => event.service.name).sort()).toEqual([
        'fresh',
        'old',
      ]);
    }),
  );
}

it('the capacity sender itself refuses to send while paused', async () => {
  const attempt = vi.fn<() => Promise<string | null>>(async () => null);
  const send = createCapacitySender(
    () => false,
    () => ({ id: 1, enabled: true }) as never,
    attempt,
    () => true,
  );
  expect(await send(1, {} as never)).toBe('paused');
  expect(attempt).not.toHaveBeenCalled();
});
