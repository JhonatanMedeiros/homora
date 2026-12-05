import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { createServiceStore } from './service-store.js';

// Proposals store a hash of these rows: they must stay exactly what the `service_cards` view read.
it('reads cards with the keys, order and flags of the view', () => {
  const dir = mkdtempSync(join(tmpdir(), 'homora-card-rows-'));
  const { db } = createDatabase(join(dir, 'db.sqlite'));
  const sqlite = getSqliteHandle(db);
  try {
    sqlite.exec(`
      INSERT INTO monitors(id,name,allow_private,check_insecure,check_type,check_interval,check_url)
        VALUES (1,'NAS',1,1,'tcp',60,'tcp://nas:22'),(2,'Wiki',0,0,'http',NULL,NULL);
      INSERT INTO services(id,url,alias,category,description,icon,position,open_target)
        VALUES (2,'https://wiki.example.com','wiki','Docs','Notes','',0,'same-tab'),
               (1,'https://nas.example.com',NULL,'Home','','nas',3,'new-tab');`);
    const view = sqlite
      .prepare(
        'SELECT id,name,url,alias,category,description,icon,position,allow_private as allowPrivate,check_insecure as checkInsecure,check_type as checkType,check_interval as checkInterval,expected_status as expectedStatus,check_path as checkPath,check_url as checkUrl,check_match as checkMatch,open_target as openTarget FROM service_cards ORDER BY id',
      )
      .all();
    const rows = createServiceStore(sqlite);
    expect(JSON.stringify(rows.list('id'))).toBe(JSON.stringify(view));
    expect(rows.list().map((row) => row.id)).toEqual([2, 1]);
    expect(JSON.stringify(rows.find(1))).toBe(JSON.stringify(view[0]));
    expect(rows.find(9)).toBeUndefined();
  } finally {
    sqlite.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
