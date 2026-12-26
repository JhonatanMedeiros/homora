import { DatabaseSync, backup } from 'node:sqlite';
import { constants } from 'node:fs';
import { access, chmod, copyFile, mkdir, open, readdir, rm, unlink } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

/** A restored copy must be asked again before it collects individual devices. */
function withdrawCollectionConsent(snapshot) {
  const columns = new Set(
    snapshot
      .prepare("SELECT name FROM pragma_table_info('inventory_device_sources')")
      .all()
      .map((column) => column.name),
  );
  // Older databases have no such table, or no collection report to clear.
  if (columns.size === 0) return;
  snapshot.exec('UPDATE inventory_device_sources SET individual=0, consented_at=NULL');
  if (columns.has('collection'))
    snapshot.exec('UPDATE inventory_device_sources SET collection=NULL');
}

/** Who used how much, and who came and went, go with the consent. The interface totals stay. */
function dropCollectedHistory(snapshot) {
  for (const table of [
    'network_client_traffic',
    'network_client_counters',
    'network_events',
    'network_event_states',
    'network_source_periods',
  ])
    if (snapshot.prepare('SELECT 1 FROM sqlite_master WHERE type=? AND name=?').get('table', table))
      snapshot.exec(`DELETE FROM ${table}`);
}

const [sourceArg, targetArg] = process.argv.slice(2);
if (!sourceArg || !targetArg) {
  console.error('Usage: node scripts/backup.mjs <source-db> <target-file>');
  process.exitCode = 1;
} else {
  const source = resolve(sourceArg);
  const target = resolve(targetArg);
  let reserved = false;
  let pictureTarget;
  let assetsTarget;
  let db;
  try {
    if (source === target) throw new Error('Source and target must be different.');
    await access(source, constants.R_OK);
    await mkdir(dirname(target), { recursive: true });
    const file = await open(target, 'wx', 0o600);
    reserved = true;
    await file.close();
    db = new DatabaseSync(source, { readOnly: true });
    const result = db.prepare('PRAGMA integrity_check').get();
    if (result?.integrity_check !== 'ok') throw new Error('Database integrity check failed.');
    await backup(db, target);
    // Preserve the original snapshot time when this script copies a backup during restore.
    // Old or non-Homora SQLite databases without app_settings remain valid backup sources.
    const snapshot = new DatabaseSync(target);
    try {
      if (
        snapshot
          .prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='app_settings'")
          .get()
      )
        snapshot
          .prepare(
            "INSERT OR IGNORE INTO app_settings(key,value) VALUES('alert_backup_created_at',?)",
          )
          .run(String(Date.now()));
      withdrawCollectionConsent(snapshot);
      dropCollectedHistory(snapshot);
      // Deleted rows stay readable in free pages, those the running database left included.
      snapshot.exec('VACUUM');
    } finally {
      snapshot.close();
    }
    await chmod(target, 0o600);
    // The background image lives in a file next to the database: take it along when it exists,
    // so a restored copy keeps its picture. Never overwrites an existing one.
    // Only a missing file means there is no picture; any other failure is a copy that would be
    // incomplete, so it stops the backup.
    const picture = await access(`${source}.background`, constants.R_OK).then(
      () => true,
      (error) => {
        if (error.code === 'ENOENT') return false;
        throw new Error(
          `Could not read the background picture (${source}.background): ${error.code ?? 'unknown error'}.`,
        );
      },
    );
    if (picture) {
      await copyFile(`${source}.background`, `${target}.background`, constants.COPYFILE_EXCL);
      // Only a file created here may be cleaned up on failure.
      pictureTarget = `${target}.background`;
      await chmod(pictureTarget, 0o600);
    }
    // Uploaded pictures and icons are files in a directory next to the database. Only the files
    // the application writes are copied, never its temporary ones.
    const assets = await readdir(`${source}.assets`).catch((error) => {
      if (error.code === 'ENOENT') return null;
      throw error;
    });
    if (assets) {
      // Fails when the directory exists: an earlier backup is never mixed with this one.
      await mkdir(`${target}.assets`, { mode: 0o700 });
      assetsTarget = `${target}.assets`;
      for (const name of assets.filter((entry) => /^[0-9a-f]{32}\.webp$/.test(entry))) {
        const copy = `${assetsTarget}/${name}`;
        await copyFile(`${source}.assets/${name}`, copy, constants.COPYFILE_EXCL);
        await chmod(copy, 0o600);
      }
    }
    console.log(`Backup created: ${target}`);
  } catch (error) {
    if (reserved) await unlink(target).catch(() => {});
    if (pictureTarget) await unlink(pictureTarget).catch(() => {});
    if (assetsTarget) await rm(assetsTarget, { recursive: true, force: true });
    console.error(error instanceof Error ? error.message : 'Could not create backup.');
    process.exitCode = 1;
  } finally {
    db?.close();
  }
}
