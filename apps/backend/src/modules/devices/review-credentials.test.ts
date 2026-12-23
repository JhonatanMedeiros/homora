import { createDatabase, getSqliteHandle } from '@homora/db';
import { expect, it } from 'vitest';
import { createDeviceStore } from './credentials.js';
import { createDeviceReviewStore } from './review-credentials.js';
import { backup } from 'node:sqlite';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

it('isolates, lists and revokes phone review credentials independently of read tokens', () => {
  const database = createDatabase(':memory:');
  const sqlite = getSqliteHandle(database.db);
  try {
    const devices = createDeviceStore(sqlite);
    const reviews = createDeviceReviewStore(sqlite);
    const device = devices.issue('Phone');
    const first = reviews.issue(device.id, 'Phone review');
    const second = reviews.issue(device.id, 'Second review');
    expect(reviews.authenticate(device.token)).toBeNull();
    expect(devices.authenticate(first.token)).toBeNull();
    expect(reviews.authenticate(first.token)).toBe(first.id);
    expect(JSON.stringify(reviews.list())).not.toContain(first.token);
    expect(
      JSON.stringify(sqlite.prepare('SELECT * FROM device_review_tokens').all()),
    ).not.toContain(first.token);
    expect(reviews.revoke(first.id)).toBe(true);
    expect(reviews.authenticate(first.token)).toBeNull();
    expect(devices.authenticate(device.token)).toBe(device.id);
    expect(reviews.authenticate(second.token)).toBe(second.id);
    expect(devices.revoke(device.id)).toBe(true);
    expect(reviews.authenticate(second.token)).toBeNull();
    expect(() => reviews.issue(device.id, 'Unknown')).toThrow('Device unavailable');
  } finally {
    database.close();
  }
});

it('preserves only the credential hash in a backup and explains why an older restore can revive it', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'homora-review-backup-'));
  const path = join(directory, 'backup.sqlite');
  const source = createDatabase(':memory:');
  try {
    const sqlite = getSqliteHandle(source.db);
    const device = createDeviceStore(sqlite).issue('Phone');
    const reviews = createDeviceReviewStore(sqlite);
    const issued = reviews.issue(device.id, 'Phone review');
    await backup(sqlite, path);
    expect(readFileSync(path).includes(Buffer.from(issued.token))).toBe(false);
    expect(reviews.revoke(issued.id)).toBe(true);
    expect(reviews.authenticate(issued.token)).toBeNull();
    const restored = createDatabase(path);
    try {
      const restoredSqlite = getSqliteHandle(restored.db);
      expect(createDeviceReviewStore(restoredSqlite).authenticate(issued.token)).toBe(issued.id);
      expect(
        JSON.stringify(restoredSqlite.prepare('SELECT * FROM device_review_tokens').all()),
      ).not.toContain(issued.token);
      expect(restoredSqlite.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
    } finally {
      restored.close();
    }
  } finally {
    source.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
