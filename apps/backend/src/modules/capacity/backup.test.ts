import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { createVault } from '../../core/vault.js';
import { createCapacityStore } from './storage/store.js';

function seedCapacity(path: string) {
  const database = createDatabase(path);
  const sqlite = getSqliteHandle(database.db);
  sqlite.exec('PRAGMA journal_mode=WAL');
  const sealed = createVault(path).seal('synthetic-test-value', true);
  sqlite
    .prepare(
      "INSERT INTO notification_channels(id,name,type,secret,created_at) VALUES(1,'Synthetic','webhook',?,'2026-01-01')",
    )
    .run(sealed);
  const store = createCapacityStore(sqlite);
  store.register({
    id: 'series',
    sourceKind: 'agent',
    sourceId: 'synthetic',
    resourceKey: 'host',
    resourceName: 'Memory',
    metric: 'memory',
    unit: 'bytes',
    generation: 1,
    intervalMs: 60_000,
    createdAt: 0,
  });
  store.configure(
    'series',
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
  store.observe('series', { observedAt: 60_000, receivedAt: 60_000, used: 95, total: 100 });
  return database;
}
function snapshot(from: string, to: string) {
  const result = spawnSync(process.execPath, ['scripts/backup.mjs', from, to], {
    encoding: 'utf8',
  });
  expect(result.status).toBe(0);
}
function verifyRestore(path: string) {
  const database = createDatabase(path);
  try {
    const sqlite = getSqliteHandle(database.db);
    expect(sqlite.prepare('PRAGMA integrity_check').get()).toEqual({ integrity_check: 'ok' });
    expect(sqlite.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
    expect(sqlite.prepare('SELECT used,total FROM capacity_samples').get()).toEqual({
      used: 95,
      total: 100,
    });
    expect(sqlite.prepare('SELECT severity,ended_at FROM capacity_incidents').get()).toEqual({
      severity: 'critical',
      ended_at: null,
    });
    expect(sqlite.prepare('SELECT enabled FROM capacity_rules').get()).toEqual({ enabled: 1 });
    expect(sqlite.prepare('SELECT status FROM capacity_deliveries').get()).toEqual({
      status: 'pending',
    });
    const channel = sqlite.prepare('SELECT secret FROM notification_channels WHERE id=1').get() as {
      secret: string;
    };
    expect(createVault(path).unseal(channel.secret)).toBe('synthetic-test-value');
  } finally {
    database.close();
  }
}
it('restores capacity history, incidents, outbox and encrypted settings from a WAL backup', () => {
  const dir = mkdtempSync(join(process.cwd(), '.capacity-backup-test-'));
  const source = join(dir, 'source.sqlite');
  const backup = join(dir, 'backup.sqlite');
  const restored = join(dir, 'restored.sqlite');
  let database: ReturnType<typeof seedCapacity> | undefined;
  try {
    database = seedCapacity(source);
    snapshot(source, backup);
    snapshot(backup, restored);
    copyFileSync(`${source}.key`, `${restored}.key`);
    expect(existsSync(`${restored}.key`)).toBe(true);
    verifyRestore(restored);
  } finally {
    database?.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
