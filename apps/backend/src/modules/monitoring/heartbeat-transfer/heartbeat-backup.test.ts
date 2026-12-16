import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createDatabase, getSqliteHandle, heartbeats, syncDatabase } from '@homora/db';
import { expect, it } from 'vitest';
import { createHeartbeatConfig } from '../heartbeat-config/heartbeat-config.js';
import { createHeartbeatEngine } from '../heartbeat-scheduling/heartbeat-engine.js';

it('restores heartbeat credentials, incident state and deadlines from a database backup', () => {
  const directory = mkdtempSync(join(tmpdir(), 'homora-heartbeat-backup-'));
  const sourcePath = join(directory, 'source.sqlite');
  const backupPath = join(directory, 'backup.sqlite');
  const restoredPath = join(directory, 'restored.sqlite');
  try {
    const source = createDatabase(sourcePath);
    const db = getSqliteHandle(source.db);
    let now = 1_000;
    const config = createHeartbeatConfig(db, () => now);
    const created = config.create({
      name: 'Job',
      schedule: { kind: 'interval', intervalMs: 60_000, anchor: 0 },
      toleranceMs: 10_000,
      maxRuntimeMs: null,
      isPublic: false,
    });
    const engine = createHeartbeatEngine(
      db,
      () => {},
      () => {},
      () => now,
    );
    now = 70_001;
    expect(engine.tick(created.heartbeat.id).transitions).toMatchObject([
      { kind: 'down', startedAt: 70_000 },
    ]);
    const backup = spawnSync(process.execPath, ['scripts/backup.mjs', sourcePath, backupPath], {
      encoding: 'utf8',
    });
    expect(backup.status).toBe(0);
    source.close();
    const restore = spawnSync(process.execPath, ['scripts/backup.mjs', backupPath, restoredPath], {
      encoding: 'utf8',
    });
    expect(restore.status).toBe(0);
    verifyRestoredBackup(restoredPath, created.heartbeat.id, created.token);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

function verifyRestoredBackup(restoredPath: string, monitorId: number, token: string) {
  const restored = createDatabase(restoredPath);
  try {
    const restoredDb = getSqliteHandle(restored.db);
    const stored = syncDatabase(restoredDb)
      .select({ hash: heartbeats.tokenHash })
      .from(heartbeats)
      .get()!;
    expect(stored.hash).not.toBe(token);
    const now = 120_000;
    const restoredEngine = createHeartbeatEngine(
      restoredDb,
      () => {},
      () => {},
      () => now,
    );
    expect(
      restoredEngine.receive(monitorId, token, {
        type: 'signal',
        eventId: 'restored',
      }),
    ).toBe('accepted');
    expect(createHeartbeatConfig(restoredDb, () => now).get(monitorId)).toMatchObject({
      status: 'healthy',
    });
  } finally {
    restored.close();
  }
}
