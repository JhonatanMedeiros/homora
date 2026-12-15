import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { createDatabase, getSqliteHandle } from './index.js';
import { APPEARANCE_MIGRATIONS, UNDO_APPEARANCE } from './appearance-migrations.test-support.js';
import { UNDO_INVENTORY } from './inventory-rollback.js';

type Db = ReturnType<typeof getSqliteHandle>;
function withPreviousSchema(seed: (db: Db) => void, check: (db: Db) => void) {
  const directory = mkdtempSync(join(tmpdir(), 'homora-capacity-widget-migration-'));
  const path = join(directory, 'test.sqlite');
  try {
    const previous = createDatabase(path);
    const db = getSqliteHandle(previous.db);
    db.exec(`ALTER TABLE monitors DROP COLUMN connectivity_reference;
      ${UNDO_APPEARANCE}
  ${UNDO_INVENTORY} DROP TABLE knowledge_run_steps; DROP TABLE knowledge_runs; DROP TABLE knowledge_runbook_monitors; DROP TABLE knowledge_runbook_revisions; DROP TABLE knowledge_runbooks; DROP TABLE knowledge_resolution_dependencies; DROP TABLE knowledge_resolutions; DROP TABLE knowledge_incident_context; DROP TABLE knowledge_monitors; DROP TABLE alert_source_events; DROP TABLE alert_measurement_acknowledgements; DROP TABLE alert_incident_acknowledgements; DROP TABLE alert_silences; DROP TABLE alert_delivery_attempts; DROP TABLE alert_delivery_jobs; DROP TABLE alert_follow_ups; DROP TABLE alert_group_members; DROP TABLE alert_groups; DROP TABLE alert_decisions; DROP TABLE alert_routing_rules;
      DELETE FROM page_widgets WHERE type='summary-capacity';
      DROP TABLE heartbeat_event_order; DROP TABLE heartbeat_events; DROP TABLE heartbeat_conditions;
      DROP TABLE heartbeat_episodes; DROP TABLE heartbeat_occurrences; DROP TABLE heartbeat_runs; DROP TABLE heartbeats;
      DELETE FROM __drizzle_migrations WHERE created_at >= (SELECT created_at FROM __drizzle_migrations ORDER BY created_at DESC LIMIT 1 OFFSET ${5 + APPEARANCE_MIGRATIONS});`);
    seed(db);
    previous.close();
    const upgraded = createDatabase(path);
    try {
      expect(upgraded.migrations.appliedNow).toBe(6 + APPEARANCE_MIGRATIONS);
      const sqlite = getSqliteHandle(upgraded.db);
      check(sqlite);
      expect(sqlite.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
    } finally {
      upgraded.close();
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

it('adds the widget once while preserving customized layouts and full pages', () => {
  withPreviousSchema(
    (db) => {
      db.exec(`INSERT INTO pages(id,name,position) VALUES(9,'Full',9),(10,'Already present',10);
      INSERT INTO summary_layouts(page_id,revision) VALUES(1,7);
      INSERT INTO summary_layout_items(page_id,device,widget_id,position,width,height)
        SELECT 1,'desktop',id,0,4,2 FROM page_widgets WHERE page_id=1 ORDER BY position LIMIT 1;
      WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<40)
        INSERT INTO page_widgets(page_id,type,config,position) SELECT 9,'note','{}',i FROM n;
      INSERT INTO page_widgets(page_id,type,config,position) VALUES(10,'summary-capacity','{}',1);`);
    },
    (db) => {
      expect(
        db
          .prepare(
            "SELECT page_id,COUNT(*) AS n FROM page_widgets WHERE type='summary-capacity' GROUP BY page_id ORDER BY page_id",
          )
          .all(),
      ).toEqual([
        { page_id: 1, n: 1 },
        { page_id: 10, n: 1 },
      ]);
      expect(db.prepare('SELECT revision FROM summary_layouts WHERE page_id=1').get()).toEqual({
        revision: 7,
      });
      expect(
        db.prepare('SELECT count(*) AS n FROM summary_layout_items WHERE page_id=1').get(),
      ).toEqual({ n: 1 });
      expect(db.prepare('SELECT count(*) AS n FROM page_widgets WHERE page_id=9').get()).toEqual({
        n: 40,
      });
    },
  );
});

it('does not exceed the global widget limit while upgrading', () => {
  withPreviousSchema(
    (db) => {
      db.exec(`WITH RECURSIVE n(i) AS (SELECT 20 UNION ALL SELECT i+1 FROM n WHERE i<32)
        INSERT INTO pages(id,name,position) SELECT i,'Synthetic ' || i,i FROM n;
      WITH RECURSIVE n(i) AS (SELECT 0 UNION ALL SELECT i+1 FROM n WHERE i<488)
        INSERT INTO page_widgets(page_id,type,config,position) SELECT 20 + i/40,'note','{}',i%40 FROM n;`);
      expect(db.prepare('SELECT count(*) AS n FROM page_widgets').get()).toEqual({ n: 500 });
    },
    (db) => {
      expect(db.prepare('SELECT count(*) AS n FROM page_widgets').get()).toEqual({ n: 500 });
      expect(
        db.prepare("SELECT count(*) AS n FROM page_widgets WHERE type='summary-capacity'").get(),
      ).toEqual({ n: 0 });
    },
  );
});
