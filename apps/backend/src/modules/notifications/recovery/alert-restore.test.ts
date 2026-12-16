import { createDatabase, getSqliteHandle } from '@homora/db';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { createAlertDeliveryStore } from '../delivery/alert-delivery-store.js';
import {
  pauseRestoredAlerts,
  readAlertRestorePause,
  resolveAlertRestorePause,
} from './alert-restore.js';
import type { NotificationEvent } from '../notification-transitions.js';

const event: NotificationEvent = {
  event: 'down',
  service: { id: 1, name: 'Probe' },
  status: 'unavailable',
  reason: 'no-response',
  httpStatus: null,
  latencyMs: null,
  at: '2026-01-01T00:00:00.000Z',
};
const writer = { actor: 'user:synthetic', ipAddress: '127.0.0.1' };

it('persists the pause and discards only work from the snapshot', () => {
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  try {
    const store = createAlertDeliveryStore(db);
    store.enqueue(1, event, 100);
    db.prepare("INSERT INTO app_settings(key,value) VALUES('alert_backup_created_at','50')").run();
    pauseRestoredAlerts(db, 101);
    pauseRestoredAlerts(db, 102);
    store.enqueue(2, event, 103);
    expect(readAlertRestorePause(db)).toMatchObject({ pausedAt: 101, snapshotAt: 50, maxJobId: 1 });
    expect(store.claim(104, 100)).toBeUndefined();
    expect(() => store.startTest(1, event, 104)).toThrow('Alert delivery paused after restore');
    expect(resolveAlertRestorePause(db, 'discard', writer, 105)).toBe(true);
    expect(db.prepare('SELECT state FROM alert_delivery_jobs ORDER BY id').all()).toEqual([
      { state: 'cancelled' },
      { state: 'pending' },
    ]);
    expect(
      db
        .prepare("SELECT action,detail FROM audit_events WHERE action='alert-restore-resolve'")
        .get(),
    ).toEqual({ action: 'alert-restore-resolve', detail: 'discard' });
    expect(readAlertRestorePause(db)).toBeNull();
    expect(
      db.prepare("SELECT value FROM app_settings WHERE key='alert_backup_created_at'").get(),
    ).toBeUndefined();
    expect(store.claim(106, 100)?.channelId).toBe(2);
  } finally {
    database.close();
  }
});

it('marks an interrupted attempt uncertain before resuming the restored job', () => {
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  try {
    const store = createAlertDeliveryStore(db);
    store.enqueue(1, event, 100);
    const old = store.claim(100, 60_000)!;
    pauseRestoredAlerts(db, 101);
    expect(resolveAlertRestorePause(db, 'resume', writer, 102)).toBe(true);
    expect(store.finish(old, 103, 'accepted', null)).toBe(false);
    expect(db.prepare('SELECT result FROM alert_delivery_attempts').get()).toEqual({
      result: 'uncertain',
    });
    expect(store.claim(103, 60_000)?.attempts).toBe(2);
    expect(resolveAlertRestorePause(db, 'resume', writer, 104)).toBe(false);
  } finally {
    database.close();
  }
});

it('keeps the pause across process restarts and fails closed if its record is invalid', () => {
  const directory = mkdtempSync(join(tmpdir(), 'homora-alert-restore-'));
  const path = join(directory, 'test.sqlite');
  try {
    const first = createDatabase(path);
    const firstDb = getSqliteHandle(first.db);
    createAlertDeliveryStore(firstDb).enqueue(1, event, 100);
    pauseRestoredAlerts(firstDb, 101);
    first.close();
    const second = createDatabase(path);
    try {
      const db = getSqliteHandle(second.db);
      const store = createAlertDeliveryStore(db);
      expect(readAlertRestorePause(db)?.pausedAt).toBe(101);
      expect(store.claim(102, 100)).toBeUndefined();
      db.prepare("UPDATE app_settings SET value='{}' WHERE key='alert_restore_pause'").run();
      expect(() => store.claim(103, 100)).toThrow('Invalid input');
      expect(db.prepare('SELECT state FROM alert_delivery_jobs').get()).toEqual({
        state: 'pending',
      });
    } finally {
      second.close();
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
