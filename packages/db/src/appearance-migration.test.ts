import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { createDatabase, getSqliteHandle } from './index.js';
import { APPEARANCE_MIGRATIONS, UNDO_APPEARANCE } from './appearance-migrations.test-support.js';

const LOOK = '{"version":2,"accent":"violet","background":"sand","cardOpacity":80,"image":null}';

it('adds the appearance tables without touching the stored look or the pages', () => {
  const directory = mkdtempSync(join(tmpdir(), 'homora-appearance-migration-'));
  const path = join(directory, 'test.sqlite');
  try {
    const first = createDatabase(path);
    getSqliteHandle(first.db).exec(`
      INSERT INTO pages(id,name,position) VALUES(9,'Lab',1);
      INSERT INTO app_settings(key,value) VALUES('appearance','${LOOK}');
      ${UNDO_APPEARANCE}
      DELETE FROM __drizzle_migrations WHERE id IN (SELECT id FROM __drizzle_migrations ORDER BY created_at DESC LIMIT ${APPEARANCE_MIGRATIONS});
    `);
    first.close();
    const upgraded = createDatabase(path);
    try {
      const sqlite = getSqliteHandle(upgraded.db);
      expect(upgraded.migrations.appliedNow).toBe(APPEARANCE_MIGRATIONS);
      expect(sqlite.prepare("SELECT value FROM app_settings WHERE key='appearance'").get()).toEqual(
        {
          value: LOOK,
        },
      );
      expect(sqlite.prepare('SELECT name FROM pages WHERE id=9').get()).toEqual({ name: 'Lab' });
      expect(sqlite.prepare('SELECT COUNT(*) AS n FROM appearance_assets').get()).toEqual({ n: 0 });
      expect(sqlite.prepare('SELECT COUNT(*) AS n FROM themes').get()).toEqual({ n: 0 });
      // Every existing page follows the installation until someone changes it.
      expect(sqlite.prepare('SELECT COUNT(*) AS n FROM page_appearances').get()).toEqual({ n: 0 });
      expect(sqlite.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
    } finally {
      upgraded.close();
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

it('adds the library order and page schedules without losing pictures or page looks', () => {
  const directory = mkdtempSync(join(tmpdir(), 'homora-appearance-columns-'));
  const path = join(directory, 'test.sqlite');
  try {
    const first = createDatabase(path);
    getSqliteHandle(first.db).exec(`
      ALTER TABLE appearance_assets DROP COLUMN position;
      ALTER TABLE page_appearances DROP COLUMN plan;
      DELETE FROM __drizzle_migrations WHERE id IN (SELECT id FROM __drizzle_migrations ORDER BY created_at DESC LIMIT 1);
      INSERT INTO pages(id,name,position) VALUES(9,'Lab',1);
      INSERT INTO page_appearances(page_id,overrides) VALUES(9,'{"blur":true}');
      INSERT INTO appearance_assets(id,kind,sha256,width,height,bytes,original_bytes,average,created_at)
        VALUES('${'a'.repeat(32)}','wallpaper','x',1,1,1,1,'#000000',1);
    `);
    first.close();
    const upgraded = createDatabase(path);
    try {
      const sqlite = getSqliteHandle(upgraded.db);
      expect(upgraded.migrations.appliedNow).toBe(1);
      expect(sqlite.prepare('SELECT overrides, plan FROM page_appearances').get()).toEqual({
        overrides: '{"blur":true}',
        plan: null,
      });
      expect(sqlite.prepare('SELECT label, position FROM appearance_assets').get()).toEqual({
        label: '',
        position: null,
      });
      expect(sqlite.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
    } finally {
      upgraded.close();
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
