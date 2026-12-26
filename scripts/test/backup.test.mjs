import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { chmod, mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

test('backup preserves data and does not overwrite existing target', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'homora-backup-'));
  try {
    const source = join(dir, 'source.sqlite');
    const target = join(dir, 'backup.sqlite');
    const db = new DatabaseSync(source);
    db.exec("CREATE TABLE items (name TEXT); INSERT INTO items VALUES ('Jellyfin');");
    db.close();
    const run = () =>
      spawnSync(process.execPath, ['scripts/backup.mjs', source, target], { encoding: 'utf8' });
    assert.equal(run().status, 0);
    assert.notEqual(run().status, 0);
    const restored = new DatabaseSync(target, { readOnly: true });
    assert.equal(restored.prepare('SELECT name FROM items').get().name, 'Jellyfin');
    restored.close();
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('records backup time in the copy and preserves it when copying for restore', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'homora-backup-date-'));
  try {
    const source = join(dir, 'source.sqlite');
    const target = join(dir, 'backup.sqlite');
    const restoredPath = join(dir, 'restored.sqlite');
    const db = new DatabaseSync(source);
    db.exec('CREATE TABLE app_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)');
    const start = Date.now();
    const backup = spawnSync(process.execPath, ['scripts/backup.mjs', source, target], {
      encoding: 'utf8',
    });
    assert.equal(backup.status, 0, backup.stderr);
    assert.equal(
      db.prepare("SELECT value FROM app_settings WHERE key='alert_backup_created_at'").get(),
      undefined,
    );
    db.close();
    const copy = new DatabaseSync(target, { readOnly: true });
    const timestamp = Number(
      copy.prepare("SELECT value FROM app_settings WHERE key='alert_backup_created_at'").get()
        .value,
    );
    copy.close();
    assert.ok(timestamp >= start && timestamp <= Date.now());
    const restore = spawnSync(process.execPath, ['scripts/backup.mjs', target, restoredPath], {
      encoding: 'utf8',
    });
    assert.equal(restore.status, 0, restore.stderr);
    const restored = new DatabaseSync(restoredPath, { readOnly: true });
    assert.equal(
      Number(
        restored.prepare("SELECT value FROM app_settings WHERE key='alert_backup_created_at'").get()
          .value,
      ),
      timestamp,
    );
    restored.close();
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('backup includes changes still in WAL and allows restoring them', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'homora-backup-wal-'));
  let db;
  try {
    const source = join(dir, 'source.sqlite');
    const target = join(dir, 'backup.sqlite');
    const restoredPath = join(dir, 'restored.sqlite');
    db = new DatabaseSync(source);
    db.exec(
      "PRAGMA journal_mode=WAL; CREATE TABLE items (name TEXT); INSERT INTO items VALUES ('Jellyfin');",
    );
    const backup = spawnSync(process.execPath, ['scripts/backup.mjs', source, target], {
      encoding: 'utf8',
    });
    assert.equal(backup.status, 0, backup.stderr);
    assert.equal((await stat(target)).mode & 0o777, 0o600);
    const restore = spawnSync(process.execPath, ['scripts/backup.mjs', target, restoredPath], {
      encoding: 'utf8',
    });
    assert.equal(restore.status, 0, restore.stderr);
    const restored = new DatabaseSync(restoredPath, { readOnly: true });
    try {
      assert.equal(restored.prepare('SELECT name FROM items').get().name, 'Jellyfin');
      assert.equal(restored.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
    } finally {
      restored.close();
    }
  } finally {
    db?.close();
    await rm(dir, { recursive: true, force: true });
  }
});

test('source failure does not leave incomplete backup nor modify existing target', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'homora-backup-invalid-'));
  try {
    const source = join(dir, 'invalid.sqlite');
    const target = join(dir, 'backup.sqlite');
    await writeFile(source, 'not a SQLite database');
    const run = () =>
      spawnSync(process.execPath, ['scripts/backup.mjs', source, target], { encoding: 'utf8' });
    assert.notEqual(run().status, 0);
    await assert.rejects(stat(target), { code: 'ENOENT' });
    await writeFile(target, 'previous backup');
    assert.notEqual(run().status, 0);
    assert.equal(await readFile(target, 'utf8'), 'previous backup');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

const run = (from, to) =>
  spawnSync(process.execPath, ['scripts/backup.mjs', from, to], { encoding: 'utf8' });

test('backup takes the background image along and a restore round trip keeps it', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'homora-backup-image-'));
  try {
    const source = join(dir, 'source.sqlite');
    const target = join(dir, 'backup.sqlite');
    const restoredPath = join(dir, 'restored.sqlite');
    const db = new DatabaseSync(source);
    db.exec("CREATE TABLE items (name TEXT); INSERT INTO items VALUES ('Jellyfin');");
    db.close();
    const picture = Buffer.from('processed-picture-bytes');
    await writeFile(`${source}.background`, picture);
    assert.equal(run(source, target).status, 0);
    assert.deepEqual(await readFile(`${target}.background`), picture);
    assert.equal((await stat(`${target}.background`)).mode & 0o777, 0o600);
    assert.equal(run(target, restoredPath).status, 0);
    assert.deepEqual(await readFile(`${restoredPath}.background`), picture);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('a database without a picture makes a backup without one', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'homora-backup-noimage-'));
  try {
    const source = join(dir, 'source.sqlite');
    const target = join(dir, 'backup.sqlite');
    new DatabaseSync(source).close();
    const result = spawnSync(process.execPath, ['scripts/backup.mjs', source, target], {
      encoding: 'utf8',
    });
    assert.equal(result.status, 0, result.stderr);
    await assert.rejects(stat(`${target}.background`), { code: 'ENOENT' });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('an existing picture next to the target is never overwritten or deleted', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'homora-backup-keep-'));
  try {
    const source = join(dir, 'source.sqlite');
    const target = join(dir, 'backup.sqlite');
    new DatabaseSync(source).close();
    await writeFile(`${source}.background`, 'new');
    await writeFile(`${target}.background`, 'previous');
    const result = spawnSync(process.execPath, ['scripts/backup.mjs', source, target], {
      encoding: 'utf8',
    });
    assert.notEqual(result.status, 0);
    assert.equal(await readFile(`${target}.background`, 'utf8'), 'previous');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

const runBackup = (from, to) =>
  spawnSync(process.execPath, ['scripts/backup.mjs', from, to], { encoding: 'utf8' });

test('copies every uploaded asset, and restores them into a fresh installation', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'homora-backup-assets-'));
  try {
    const source = join(dir, 'source.sqlite');
    new DatabaseSync(source).close();
    const names = [`${'a'.repeat(32)}.webp`, `${'b'.repeat(32)}.webp`];
    const [name] = names;
    await mkdir(`${source}.assets`);
    for (const file of names) await writeFile(join(`${source}.assets`, file), `picture ${file}`);
    await writeFile(join(`${source}.assets`, `${name}.0a1b.tmp`), 'partial upload');
    const target = join(dir, 'backup.sqlite');
    const restored = join(dir, 'fresh', 'homora.sqlite');
    assert.equal(runBackup(source, target).status, 0);
    assert.equal(runBackup(target, restored).status, 0);
    assert.deepEqual((await readdir(`${restored}.assets`)).sort(), names);
    for (const file of names)
      assert.equal(await readFile(join(`${restored}.assets`, file), 'utf8'), `picture ${file}`);
    // A directory left from something else is never written into, and nothing is left half done.
    const occupied = join(dir, 'occupied.sqlite');
    await mkdir(`${occupied}.assets`);
    assert.notEqual(runBackup(source, occupied).status, 0);
    await assert.rejects(stat(occupied));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('an unreadable background picture fails the backup and names it', async (context) => {
  if (process.getuid?.() === 0) return context.skip('root can read any file');
  const dir = await mkdtemp(join(tmpdir(), 'homora-backup-unreadable-'));
  try {
    const source = join(dir, 'source.sqlite');
    const target = join(dir, 'backup.sqlite');
    const db = new DatabaseSync(source);
    db.exec('CREATE TABLE items (name TEXT)');
    db.close();
    await writeFile(`${source}.background`, 'picture');
    await chmod(`${source}.background`, 0o000);
    const result = spawnSync(process.execPath, ['scripts/backup.mjs', source, target], {
      encoding: 'utf8',
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /background/u);
    assert.doesNotMatch(result.stdout, /Backup created/u);
    // Nothing that looks like a complete copy is left behind.
    await assert.rejects(stat(target));
    await assert.rejects(stat(`${target}.background`));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('a missing background picture is simply absent, and a readable one is copied', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'homora-backup-picture-'));
  try {
    const source = join(dir, 'source.sqlite');
    const db = new DatabaseSync(source);
    db.exec('CREATE TABLE items (name TEXT)');
    db.close();
    const missing = join(dir, 'missing.sqlite');
    assert.equal(
      spawnSync(process.execPath, ['scripts/backup.mjs', source, missing], { encoding: 'utf8' })
        .status,
      0,
    );
    await assert.rejects(stat(`${missing}.background`));
    await writeFile(`${source}.background`, 'picture');
    const present = join(dir, 'present.sqlite');
    assert.equal(
      spawnSync(process.execPath, ['scripts/backup.mjs', source, present], { encoding: 'utf8' })
        .status,
      0,
    );
    assert.equal(await readFile(`${present}.background`, 'utf8'), 'picture');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

function readConsent(path) {
  const open = new DatabaseSync(path, { readOnly: true });
  const row = open.prepare('SELECT individual, consented_at FROM inventory_device_sources').get();
  open.close();
  return { ...row };
}

test('a copy never keeps consent to collect individual devices', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'homora-backup-consent-'));
  try {
    const source = join(dir, 'source.sqlite');
    const target = join(dir, 'backup.sqlite');
    const db = new DatabaseSync(source);
    db.exec(`CREATE TABLE inventory_device_sources (
        connection_id INTEGER PRIMARY KEY, individual INTEGER NOT NULL, consented_at INTEGER);
      INSERT INTO inventory_device_sources VALUES (1, 1, 100);`);
    db.close();
    const backup = spawnSync(process.execPath, ['scripts/backup.mjs', source, target], {
      encoding: 'utf8',
    });
    assert.equal(backup.status, 0, backup.stderr);
    assert.deepEqual(readConsent(target), { individual: 0, consented_at: null });
    // The running database is only read.
    assert.deepEqual(readConsent(source), { individual: 1, consented_at: 100 });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('a copy drops what the last collection found along with the consent', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'homora-backup-report-'));
  try {
    const source = join(dir, 'source.sqlite');
    const target = join(dir, 'backup.sqlite');
    const db = new DatabaseSync(source);
    db.exec(`CREATE TABLE inventory_device_sources (
        connection_id INTEGER PRIMARY KEY, individual INTEGER NOT NULL, consented_at INTEGER,
        collection TEXT);
      INSERT INTO inventory_device_sources VALUES (1, 1, 100, '{}');`);
    db.close();
    const backup = spawnSync(process.execPath, ['scripts/backup.mjs', source, target], {
      encoding: 'utf8',
    });
    assert.equal(backup.status, 0, backup.stderr);
    const copy = new DatabaseSync(target, { readOnly: true });
    const row = copy.prepare('SELECT individual, collection FROM inventory_device_sources').get();
    copy.close();
    assert.deepEqual({ ...row }, { individual: 0, collection: null });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('a copy keeps interface totals and drops who used how much and who came and went', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'homora-backup-traffic-'));
  try {
    const source = join(dir, 'source.sqlite');
    const target = join(dir, 'backup.sqlite');
    const db = new DatabaseSync(source);
    const tables = [
      'network_traffic_buckets',
      'network_client_traffic',
      'network_client_counters',
      'network_events',
      'network_event_states',
      'network_source_periods',
    ];
    for (const table of tables)
      db.exec(`CREATE TABLE ${table}(value INTEGER); INSERT INTO ${table} VALUES (1);`);
    db.close();
    const backup = spawnSync(process.execPath, ['scripts/backup.mjs', source, target], {
      encoding: 'utf8',
    });
    assert.equal(backup.status, 0, backup.stderr);
    const counts = (path) => {
      const open = new DatabaseSync(path, { readOnly: true });
      const found = tables.map(
        (table) => open.prepare(`SELECT count(*) AS n FROM ${table}`).get().n,
      );
      open.close();
      return found;
    };
    assert.deepEqual(counts(target), [1, 0, 0, 0, 0, 0]);
    // The running database is only read.
    assert.deepEqual(counts(source), [1, 1, 1, 1, 1, 1]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

/** How SQLite writes an integer of this size inside a record: eight bytes, big endian. */
const stored = (value) => {
  const bytes = Buffer.alloc(8);
  bytes.writeBigInt64BE(value);
  return bytes;
};

test('a copy holds no dropped traffic in its free pages, removed before or by the backup', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'homora-backup-pages-'));
  try {
    const source = join(dir, 'source.sqlite');
    const target = join(dir, 'backup.sqlite');
    const present = 0x0011223344556677n;
    const erasedEarlier = 0x0066554433221100n;
    const db = new DatabaseSync(source);
    // What a build without secure deletion leaves behind.
    db.exec(`PRAGMA secure_delete=OFF;
      CREATE TABLE network_client_traffic(value INTEGER);
      CREATE TABLE network_client_counters(value INTEGER);
      CREATE TABLE items(name TEXT); INSERT INTO items VALUES ('Jellyfin');`);
    db.prepare('INSERT INTO network_client_counters VALUES (?)').run(erasedEarlier);
    db.exec('DELETE FROM network_client_counters');
    db.prepare('INSERT INTO network_client_traffic VALUES (?)').run(present);
    db.close();
    const before = await readFile(source);
    assert.ok(before.includes(stored(present)) && before.includes(stored(erasedEarlier)));
    const result = run(source, target);
    assert.equal(result.status, 0, result.stderr);
    const copy = await readFile(target);
    assert.equal(copy.includes(stored(present)), false, 'traffic dropped by the backup');
    assert.equal(copy.includes(stored(erasedEarlier)), false, 'traffic erased before it');
    const open = new DatabaseSync(target, { readOnly: true });
    assert.equal(open.prepare('SELECT name FROM items').get().name, 'Jellyfin');
    open.close();
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('backup keeps the house plan, which is a drawing and not collected data', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'homora-backup-house-'));
  try {
    const source = join(dir, 'source.sqlite');
    const target = join(dir, 'backup.sqlite');
    const db = new DatabaseSync(source, { enableForeignKeyConstraints: false });
    const sql = await readFile('packages/db/migrations/0082_marvelous_raza.sql', 'utf8');
    for (const statement of sql.split('--> statement-breakpoint')) db.exec(statement);
    db.exec(`
      INSERT INTO inventory_house (id, version, updated_at) VALUES (1, 3, 0);
      INSERT INTO inventory_house_floors (id, uid, name, position) VALUES (1, 'f', 'Ground', 0);
      INSERT INTO inventory_house_rooms
        (floor_id, room_id, location_id, name, x, y, width, height, position)
        VALUES (1, 'a', NULL, 'Study', 0, 0, 4, 3, 0);
      INSERT INTO inventory_house_walls (floor_id, room_a, room_b, material)
        VALUES (1, 'a', 'b', 'open');
      INSERT INTO inventory_house_access_points (asset_id, floor_id, x, y) VALUES (7, 1, 1, 1.25);
    `);
    db.close();
    const copied = spawnSync(process.execPath, ['scripts/backup.mjs', source, target], {
      encoding: 'utf8',
    });
    assert.equal(copied.status, 0, copied.stderr);
    const copy = new DatabaseSync(target, { readOnly: true });
    for (const table of [
      'inventory_house',
      'inventory_house_floors',
      'inventory_house_rooms',
      'inventory_house_walls',
      'inventory_house_access_points',
    ])
      assert.equal(copy.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n, 1, table);
    copy.close();
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
