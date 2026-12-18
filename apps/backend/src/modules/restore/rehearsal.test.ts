import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { createVault } from '../../core/vault.js';
import { rehearseRestore } from './rehearsal.js';

const NOW = Date.parse('2026-12-10T12:00:00Z');
let dir: string;
let path: string;

/** A synthetic installation: one sealed channel secret, one picture, one pending delivery. */
function build(options: { sealed?: boolean; asset?: boolean; oldAlert?: boolean } = {}) {
  const { sealed = true, asset = true, oldAlert = false } = options;
  const handle = createDatabase(path);
  const sqlite = getSqliteHandle(handle.db);
  const secret = sealed ? createVault(path).seal('INERT-WEBHOOK-MARKER', true) : '';
  sqlite
    .prepare(
      "INSERT INTO notification_channels(id,name,type,secret,created_at) VALUES(1,'Chat','webhook',?,'2026-12-01')",
    )
    .run(secret);
  sqlite
    .prepare(
      "INSERT INTO appearance_assets(id,kind,sha256,width,height,bytes,original_bytes,average,created_at) VALUES('pic1','wallpaper','h',1,1,1,1,'#000',1)",
    )
    .run();
  sqlite
    .prepare(
      "INSERT INTO alert_delivery_jobs(channel_id,event,kind,state,due_at,created_at) VALUES(1,'down','event','pending',?,?)",
    )
    .run(NOW, oldAlert ? NOW - 5 * 86_400_000 : NOW - 60_000);
  sqlite
    .prepare("INSERT OR REPLACE INTO app_settings(key,value) VALUES('alert_backup_created_at',?)")
    .run(String(NOW - 3_600_000));
  handle.close();
  if (asset) {
    mkdirSync(`${path}.assets`);
    writeFileSync(join(`${path}.assets`, 'pic1.webp'), 'x');
  }
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'homora-rehearsal-'));
  path = join(dir, 'backup.sqlite');
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const status = (result: Awaited<ReturnType<typeof rehearseRestore>>, id: string) =>
  result.components.find((component) => component.id === id);

it('says a complete copy is ready and counts pending work by type without values', async () => {
  build();
  const result = await rehearseRestore(path, { now: NOW });
  expect(result.verdict).toBe('ready');
  expect(result.components.map((c) => [c.id, c.status])).toEqual([
    ['file', 'ok'],
    ['integrity', 'ok'],
    ['migrations', 'ok'],
    ['key', 'ok'],
    ['session-secret', 'ok'],
    ['assets', 'ok'],
    ['pending', 'ok'],
  ]);
  expect(result.pending).toEqual([{ kind: 'delivery:event', count: 1, oldestAt: NOW - 60_000 }]);
  expect(result.backupCreatedAt).toBe(new Date(NOW - 3_600_000).toISOString());
  expect(JSON.stringify(result)).not.toMatch(/INERT|webhook/);
});

it('names a missing file, a missing key, a key that does not match and a missing picture', async () => {
  const absent = await rehearseRestore(join(dir, 'none.sqlite'), { now: NOW });
  expect(absent.verdict).toBe('not-ready');
  expect(status(absent, 'file')).toMatchObject({ status: 'missing' });

  build({ asset: false });
  rmSync(`${path}.key`);
  const noKey = await rehearseRestore(path, { now: NOW });
  expect(status(noKey, 'key')).toMatchObject({ status: 'missing', code: 'key-missing' });
  expect(status(noKey, 'assets')).toMatchObject({ status: 'missing', counts: { missing: 1 } });
  expect(noKey.verdict).toBe('not-ready');

  writeFileSync(`${path}.key`, Buffer.alloc(32, 7), { mode: 0o600 });
  expect(status(await rehearseRestore(path, { now: NOW }), 'key')).toMatchObject({
    status: 'incompatible',
    code: 'key-mismatch',
  });
  writeFileSync(`${path}.key`, Buffer.alloc(5));
  expect(status(await rehearseRestore(path, { now: NOW }), 'key')).toMatchObject({
    status: 'incompatible',
    code: 'key-invalid',
  });
});

it('needs no key when nothing is sealed, and warns about an old pending alert', async () => {
  build({ sealed: false, oldAlert: true });
  const result = await rehearseRestore(path, { now: NOW });
  expect(status(result, 'key')).toMatchObject({ status: 'ok', code: 'key-not-needed' });
  expect(status(result, 'pending')).toMatchObject({ status: 'warning', code: 'pending-old' });
  expect(result.verdict).toBe('ready-with-warnings');
});

it('refuses a database written by a newer build and one that is not a database', async () => {
  build();
  const handle = createDatabase(path);
  getSqliteHandle(handle.db).exec(
    "INSERT INTO __drizzle_migrations(hash,created_at) VALUES('future',99999999999999)",
  );
  handle.close();
  const ahead = await rehearseRestore(path, { now: NOW });
  expect(status(ahead, 'migrations')).toMatchObject({ status: 'incompatible', code: 'ahead' });
  expect(ahead.verdict).toBe('not-ready');

  writeFileSync(path, 'this is not a database file at all, just text');
  chmodSync(path, 0o600);
  expect(status(await rehearseRestore(path, { now: NOW }), 'integrity')).toMatchObject({
    status: 'incompatible',
  });
});

it('works on a throwaway copy and leaves the original and its folder untouched', async () => {
  build();
  const before = readdirSync(dir).sort();
  await rehearseRestore(path, { now: NOW });
  expect(readdirSync(dir).sort()).toEqual(before);
  expect(existsSync(`${path}-wal`)).toBe(false);
});

it('reports a check as skipped when an older backup does not have the table yet', async () => {
  build();
  const handle = createDatabase(path);
  const sqlite = getSqliteHandle(handle.db);
  sqlite.exec('PRAGMA foreign_keys = OFF; DROP TABLE appearance_assets;');
  sqlite.exec(
    'DELETE FROM __drizzle_migrations WHERE id = (SELECT MAX(id) FROM __drizzle_migrations)',
  );
  handle.close();
  const result = await rehearseRestore(path, { now: NOW });
  expect(status(result, 'assets')).toMatchObject({ status: 'warning', code: 'unchecked' });
  expect(status(result, 'migrations')).toMatchObject({ status: 'ok', code: 'upgradable' });
  expect(result.verdict).toBe('ready-with-warnings');
});
