import { describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { createDatabase, getSqliteHandle, monitors, services } from './index.js';
import {
  LATER_MIGRATIONS,
  UNDO_DEVICES,
  UNDO_LATER,
} from './appearance-migrations.test-support.js';
import { UNDO_INVENTORY } from './inventory-rollback.js';

/** Undoes the connectivity reference column, the newest migration (ADR 0059). */
const UNDO_CONNECTIVITY = `ALTER TABLE monitors DROP COLUMN connectivity_reference;`;

/** Undoes the operational memory tables and everything added after them. */
const UNDO_KNOWLEDGE = `
  ${UNDO_CONNECTIVITY}
  ${UNDO_LATER}
  ${UNDO_INVENTORY}
  DROP TABLE knowledge_run_steps;
  DROP TABLE knowledge_runs;
  DROP TABLE knowledge_runbook_monitors;
  DROP TABLE knowledge_runbook_revisions;
  DROP TABLE knowledge_runbooks;
  DROP TABLE knowledge_resolution_dependencies;
  DROP TABLE knowledge_resolutions;
  DROP TABLE knowledge_incident_context;
  DROP TABLE knowledge_monitors;
`;

const UNDO_ALERTS = `
  ${UNDO_KNOWLEDGE}
  DROP TABLE alert_source_events;
  DROP TABLE alert_measurement_acknowledgements;
  DROP TABLE alert_incident_acknowledgements;
  DROP TABLE alert_silences;
  DROP TABLE alert_delivery_attempts;
  DROP TABLE alert_delivery_jobs;
  DROP TABLE alert_follow_ups;
  DROP TABLE alert_group_members;
  DROP TABLE alert_groups;
  DROP TABLE alert_decisions;
  DROP TABLE alert_routing_rules;
`;

/** Remove heartbeat tables when reconstructing an older schema. */
const UNDO_HEARTBEATS = `
  ${UNDO_ALERTS}
  DROP TABLE heartbeat_event_order;
  DROP TABLE heartbeat_events;
  DROP TABLE heartbeat_conditions;
  DROP TABLE heartbeat_episodes;
  DROP TABLE heartbeat_occurrences;
  DROP TABLE heartbeat_runs;
  DROP TABLE heartbeats;
`;

/** Undoes migration 0058 (remote agent checks), so older upgrade tests can start from before it. */
const UNDO_AGENT_CHECKS = `
  DROP TABLE agent_monitors;
  DROP TABLE agent_checks;
  ALTER TABLE measurement_incidents DROP COLUMN source_id;
  ALTER TABLE docker_push_sources DROP COLUMN checks_received_at;
`;

/** Undoes migration 0057 (incident updates), so older upgrade tests can start from before it. */
const UNDO_CAPACITY = `
  DELETE FROM page_widgets WHERE type = 'summary-capacity';
  DROP TABLE capacity_maintenance_events;
  DROP TABLE capacity_imports;
  DROP TABLE capacity_deliveries;
  DROP TABLE capacity_transitions;
  DROP TABLE capacity_incidents;
  DROP TABLE capacity_rules;
  DROP TABLE capacity_buckets;
  DROP TABLE capacity_samples;
  DROP TABLE capacity_series;
`;
const UNDO_AUTO_APPROVALS = `${UNDO_CAPACITY} DROP TABLE agent_auto_approvals; ALTER TABLE inbox_notifications DROP COLUMN proposal_id;`;
const UNDO_INCIDENT_UPDATES = `
  DROP TABLE incident_updates;
  DROP INDEX service_incidents_open_manual_idx;
  ALTER TABLE service_incidents DROP COLUMN origin;
`;

describe('SQLite with Drizzle', () => {
  it('creates, queries, updates and removes a service', async () => {
    const { db, close } = createDatabase(':memory:');
    try {
      const [monitor] = await db.insert(monitors).values({ name: 'Jellyfin' }).returning();
      await db.insert(services).values({
        id: monitor.id,
        url: 'http://localhost:8096/',
        category: 'Media',
        description: '',
      });
      expect(await db.select().from(services)).toHaveLength(1);
      await db
        .update(monitors)
        .set({ name: 'Jellyfin updated' })
        .where(eq(monitors.id, monitor.id));
      expect((await db.select().from(monitors))[0].name).toBe('Jellyfin updated');
      // A card goes with its monitor, but a monitor can exist without a card (a probe).
      await db
        .insert(monitors)
        .values({ name: 'WAN', checkType: 'ping', checkUrl: 'http://1.1.1.1' });
      await db.delete(monitors).where(eq(monitors.id, monitor.id));
      expect(await db.select().from(services)).toEqual([]);
      expect(await db.select().from(monitors)).toHaveLength(1);
      expect(
        getSqliteHandle(db)
          .prepare('SELECT link_url, check_url FROM monitor_targets WHERE name=?')
          .get('WAN'),
      ).toEqual({ link_url: null, check_url: 'http://1.1.1.1' });
    } finally {
      close();
    }
  });
});

/** The per-connection settings `createDatabase` applies. */
const settings = (database: ReturnType<typeof createDatabase>) => {
  const sqlite = getSqliteHandle(database.db);
  const value = (pragma: string) =>
    Object.values(sqlite.prepare(`PRAGMA ${pragma}`).get() ?? {})[0];
  return {
    journal: value('journal_mode'),
    synchronous: value('synchronous'),
    journalLimit: value('journal_size_limit'),
    busyTimeout: value('busy_timeout'),
  };
};

it('opens every connection with WAL, NORMAL sync and a bounded journal, and can refresh statistics', async () => {
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const directory = mkdtempSync(join(tmpdir(), 'homora-connection-'));
  const path = join(directory, 'test.sqlite');
  const expected = { journal: 'wal', synchronous: 1, journalLimit: 67_108_864, busyTimeout: 5000 };
  try {
    const first = createDatabase(path);
    expect(settings(first)).toEqual(expected);
    expect(() => first.optimize()).not.toThrow();
    first.close();
    // Only WAL persists in the file; the rest must be set again by every connection.
    const second = createDatabase(path);
    expect(settings(second)).toEqual(expected);
    second.close();
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

it('upgrades the monitoring view without changing cards, probes or history', async () => {
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const directory = mkdtempSync(join(tmpdir(), 'homora-target-migration-'));
  const path = join(directory, 'test.sqlite');
  try {
    const first = createDatabase(path);
    const sqlite = getSqliteHandle(first.db);
    sqlite.exec(`
      INSERT INTO monitors(id,name,check_url) VALUES (101,'card','http://192.168.1.10/health'),(102,'probe','http://192.168.1.11/');
      INSERT INTO services(id,url,category,description) VALUES (101,'https://example.test/','Media','');
      INSERT INTO service_observation_history(service_id,signature,observed_at,observation) VALUES(101,'old',1,'{"status":"available"}');
      DROP VIEW monitor_targets;
      CREATE VIEW monitor_targets AS SELECT m.id,m.name,COALESCE(s.url,m.check_url) AS url,m.allow_private,m.check_insecure,m.check_type,m.check_interval,m.expected_status,m.check_path,m.check_url,m.check_match,m.is_public FROM monitors m LEFT JOIN services s ON s.id=m.id;
      ALTER TABLE page_widgets DROP COLUMN size;
      ALTER TABLE services DROP COLUMN host_external;
      DROP TRIGGER service_identity_insert;
      DROP TABLE service_identities;
      DROP TABLE oidc_settings;
      DELETE FROM page_widgets WHERE type LIKE 'summary-%';
      DROP TABLE smtp_settings;
      ${UNDO_AGENT_CHECKS}
      ${UNDO_INCIDENT_UPDATES}
      DROP TABLE docker_push_state;
      DROP TABLE device_tokens;
      DROP TABLE summary_layout_items;
      DROP TABLE summary_layouts;
      DROP INDEX service_incidents_ended_idx;
      DROP INDEX service_uptime_rollup_hour_idx;
      ${UNDO_AUTO_APPROVALS}
      ${UNDO_HEARTBEATS} DELETE FROM __drizzle_migrations WHERE created_at >= 1794900000000;
    `);
    first.close();
    const upgraded = createDatabase(path);
    try {
      const db = getSqliteHandle(upgraded.db);
      expect(
        db.prepare('SELECT id,link_url,check_url FROM monitor_targets ORDER BY id').all(),
      ).toEqual([
        { id: 101, link_url: 'https://example.test/', check_url: 'http://192.168.1.10/health' },
        { id: 102, link_url: null, check_url: 'http://192.168.1.11/' },
      ]);
      expect(
        db
          .prepare('PRAGMA table_info(monitor_targets)')
          .all()
          .map((row) => row.name),
      ).not.toContain('url');
      expect(
        db.prepare('SELECT signature FROM service_observation_history WHERE service_id=101').get(),
      ).toEqual({ signature: 'old' });
      expect(db.prepare('SELECT url FROM service_cards WHERE id=101').get()).toEqual({
        url: 'https://example.test/',
      });
      expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
      expect(
        db.prepare('SELECT identity FROM service_identities WHERE service_id=101').get(),
      ).toMatchObject({ identity: expect.stringMatching(/^[0-9a-f]{32}$/) });
    } finally {
      upgraded.close();
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

it('adds the sign-in provider settings without touching the account or its links', async () => {
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const directory = mkdtempSync(join(tmpdir(), 'homora-oidc-migration-'));
  const path = join(directory, 'test.sqlite');
  try {
    const first = createDatabase(path);
    const sqlite = getSqliteHandle(first.db);
    const latest = sqlite
      // Undo the OIDC migration and every migration after it.
      .prepare(
        `SELECT created_at AS at FROM __drizzle_migrations ORDER BY at DESC LIMIT 1 OFFSET ${17 + LATER_MIGRATIONS}`,
      )
      .get() as { at: number };
    sqlite.exec(`
      INSERT INTO user(id,name,email,emailVerified,createdAt,updatedAt) VALUES('u','Admin','admin@example.test',0,'2026-01-01','2026-01-01');
      INSERT INTO account(id,accountId,providerId,userId,createdAt,updatedAt) VALUES('a','subject','oidc-0123456789abcdef','u','2026-01-01','2026-01-01');
      DROP TABLE oidc_settings;
      DELETE FROM page_widgets WHERE type LIKE 'summary-%';
      DROP TABLE smtp_settings;
      ${UNDO_AGENT_CHECKS}
      ${UNDO_INCIDENT_UPDATES}
      DROP TABLE docker_push_state;
      DROP TABLE device_tokens;
      DROP TABLE summary_layout_items;
      DROP TABLE summary_layouts;
      DROP INDEX service_incidents_ended_idx;
      DROP INDEX service_uptime_rollup_hour_idx;
      ${UNDO_AUTO_APPROVALS}
      ${UNDO_HEARTBEATS} DELETE FROM __drizzle_migrations WHERE created_at >= ${latest.at};
    `);
    first.close();
    const upgraded = createDatabase(path);
    try {
      const db = getSqliteHandle(upgraded.db);
      expect(upgraded.migrations.appliedNow).toBe(18 + LATER_MIGRATIONS);
      expect(db.prepare('SELECT providerId, userId FROM account').get()).toEqual({
        providerId: 'oidc-0123456789abcdef',
        userId: 'u',
      });
      expect(db.prepare('SELECT COUNT(*) AS n FROM oidc_settings').get()).toEqual({ n: 0 });
      expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
    } finally {
      upgraded.close();
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

it('keeps service identities across renames and replaces them after deletion and recreation', () => {
  const database = createDatabase(':memory:');
  const sqlite = getSqliteHandle(database.db);
  try {
    sqlite.exec(
      "INSERT INTO monitors(id,name) VALUES(42,'First'); INSERT INTO services(id,url,category,description) VALUES(42,'https://example.test','Home','');",
    );
    const read = () =>
      (
        sqlite.prepare('SELECT identity FROM service_identities WHERE service_id=42').get() as {
          identity: string;
        }
      ).identity;
    const original = read();
    expect(original).toMatch(/^[0-9a-f]{32}$/);
    sqlite.exec("UPDATE monitors SET name='Renamed' WHERE id=42");
    expect(read()).toBe(original);
    sqlite.exec(
      "DELETE FROM monitors WHERE id=42; INSERT INTO monitors(id,name) VALUES(42,'First'); INSERT INTO services(id,url,category,description) VALUES(42,'https://example.test','Home','');",
    );
    expect(read()).not.toBe(original);
  } finally {
    sqlite.close();
  }
});

it('preserves a service identity and its widget selection in a SQLite backup', async () => {
  const { backup, DatabaseSync } = await import('node:sqlite');
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const dir = mkdtempSync(join(tmpdir(), 'homora-latency-backup-'));
  const source = createDatabase(':memory:');
  const db = getSqliteHandle(source.db);
  try {
    db.exec(
      "INSERT INTO monitors(id,name) VALUES(42,'Service'); INSERT INTO services(id,url,category,description) VALUES(42,'https://example.test','Home','');",
    );
    const { identity } = db
      .prepare('SELECT identity FROM service_identities WHERE service_id=42')
      .get() as { identity: string };
    const { id } = db.prepare('SELECT id FROM pages LIMIT 1').get() as { id: number };
    db.prepare(
      "INSERT INTO page_widgets(page_id,type,name,config,version,size,position) VALUES(?,'latency-history','',?,1,'wide',0)",
    ).run(id, JSON.stringify({ target: identity, range: '7d' }));
    const path = join(dir, 'backup.sqlite');
    await backup(db, path);
    const restored = new DatabaseSync(path);
    try {
      expect(
        restored.prepare('SELECT identity FROM service_identities WHERE service_id=42').get(),
      ).toEqual({ identity });
      expect(
        JSON.parse(
          (
            restored
              .prepare("SELECT config FROM page_widgets WHERE type='latency-history'")
              .get() as { config: string }
          ).config,
        ),
      ).toEqual({ target: identity, range: '7d' });
    } finally {
      restored.close();
    }
  } finally {
    source.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('gives every page its Summary widgets and a place to arrange them, keeping what exists', async () => {
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const directory = mkdtempSync(join(tmpdir(), 'homora-summary-migration-'));
  const path = join(directory, 'test.sqlite');
  try {
    const first = createDatabase(path);
    const sqlite = getSqliteHandle(first.db);
    // The layout tables, the Summary widgets and every later migration are undone.
    const before = sqlite
      .prepare(
        `SELECT created_at AS at FROM __drizzle_migrations ORDER BY at DESC LIMIT 1 OFFSET ${16 + LATER_MIGRATIONS}`,
      )
      .get() as { at: number };
    sqlite.exec(`
      DELETE FROM page_widgets;
      INSERT INTO pages(id,name,position) VALUES(9,'Lab',1);
      INSERT INTO page_widgets(id,page_id,type,name,config,version,size,position) VALUES(7,(SELECT id FROM pages LIMIT 1),'clock','Kitchen','{}',1,'wide',3);
      DROP TABLE smtp_settings;
      ${UNDO_AGENT_CHECKS}
      ${UNDO_INCIDENT_UPDATES}
      DROP TABLE docker_push_state;
      DROP TABLE device_tokens;
      DROP TABLE summary_layout_items;
      DROP TABLE summary_layouts;
      DROP INDEX service_incidents_ended_idx;
      DROP INDEX service_uptime_rollup_hour_idx;
      ${UNDO_AUTO_APPROVALS}
      ${UNDO_HEARTBEATS} DELETE FROM __drizzle_migrations WHERE created_at >= ${before.at};
    `);
    first.close();
    const upgraded = createDatabase(path);
    try {
      const db = getSqliteHandle(upgraded.db);
      expect(upgraded.migrations.appliedNow).toBe(17 + LATER_MIGRATIONS);
      expect(db.prepare('SELECT id,name,size,position FROM page_widgets WHERE id=7').get()).toEqual(
        { id: 7, name: 'Kitchen', size: 'wide', position: 3 },
      );
      // Both pages get every Summary widget, after what they already had.
      const seeded = db
        .prepare(
          "SELECT page_id AS page,COUNT(DISTINCT type) AS n,MIN(position) AS first FROM page_widgets WHERE type LIKE 'summary-%' GROUP BY page_id ORDER BY page_id",
        )
        .all();
      expect(seeded).toEqual([
        { page: 1, n: 12, first: 4 },
        { page: 9, n: 12, first: 0 },
      ]);
      expect(db.prepare('SELECT COUNT(*) AS n FROM summary_layouts').get()).toEqual({ n: 0 });
      // Items follow their widget and their page away.
      db.exec(`
        INSERT INTO summary_layouts(page_id,revision) SELECT id,1 FROM pages LIMIT 1;
        INSERT INTO summary_layout_items(page_id,device,widget_id,position,width,height) SELECT page_id,'desktop',7,0,4,2 FROM summary_layouts;
        DELETE FROM page_widgets WHERE id=7;
      `);
      expect(db.prepare('SELECT COUNT(*) AS n FROM summary_layout_items').get()).toEqual({ n: 0 });
      expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
    } finally {
      upgraded.close();
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

it('adds device tokens without touching existing monitors', async () => {
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const directory = mkdtempSync(join(tmpdir(), 'homora-device-migration-'));
  const path = join(directory, 'test.sqlite');
  try {
    const first = createDatabase(path);
    const sqlite = getSqliteHandle(first.db);
    // The migration that creates `device_tokens`, and the ones after it, are undone.
    const latest = sqlite
      .prepare(
        `SELECT created_at AS at FROM __drizzle_migrations ORDER BY at DESC LIMIT 1 OFFSET ${14 + LATER_MIGRATIONS}`,
      )
      .get() as { at: number };
    sqlite.exec(`
      INSERT INTO monitors(id,name) VALUES(101,'card');
      INSERT INTO services(id,url,category,description) VALUES (101,'https://example.test/','Media','');
      DROP TABLE smtp_settings;
      ${UNDO_AGENT_CHECKS}
      ${UNDO_INCIDENT_UPDATES}
      DROP TABLE docker_push_state;
      DROP TABLE device_tokens;
      DROP INDEX service_incidents_ended_idx;
      DROP INDEX service_uptime_rollup_hour_idx;
      ${UNDO_AUTO_APPROVALS}
      ${UNDO_HEARTBEATS} DELETE FROM __drizzle_migrations WHERE created_at >= ${latest.at};
    `);
    first.close();
    const upgraded = createDatabase(path);
    try {
      const db = getSqliteHandle(upgraded.db);
      expect(upgraded.migrations.appliedNow).toBe(15 + LATER_MIGRATIONS);
      expect(db.prepare('SELECT name FROM monitors WHERE id=101').get()).toEqual({ name: 'card' });
      expect(db.prepare('SELECT COUNT(*) AS n FROM device_tokens').get()).toEqual({ n: 0 });
      expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
    } finally {
      upgraded.close();
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

it('adds opt-in container state without touching existing Docker sources', async () => {
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const directory = mkdtempSync(join(tmpdir(), 'homora-state-migration-'));
  const path = join(directory, 'test.sqlite');
  try {
    const first = createDatabase(path);
    const sqlite = getSqliteHandle(first.db);
    // Undo the migration that creates `docker_push_state` (0056) and the ones after it.
    sqlite.exec(`
      INSERT INTO docker_push_sources(id,name,token_hash,created_at,received_at,inventory_version,inventory) VALUES('s','NAS','hash',1,2,3,'{"containers":[]}');
      DROP TABLE smtp_settings;
      ${UNDO_AGENT_CHECKS}
      ${UNDO_INCIDENT_UPDATES}
      DROP TABLE docker_push_state;
      DROP INDEX service_incidents_ended_idx;
      DROP INDEX service_uptime_rollup_hour_idx;
      ${UNDO_AUTO_APPROVALS}
      ${UNDO_HEARTBEATS} DELETE FROM __drizzle_migrations WHERE created_at >= 1796043081088;
    `);
    first.close();
    const upgraded = createDatabase(path);
    try {
      const db = getSqliteHandle(upgraded.db);
      expect(upgraded.migrations.appliedNow).toBe(14 + LATER_MIGRATIONS);
      expect(
        db
          .prepare('SELECT name,inventory_version AS version,inventory FROM docker_push_sources')
          .get(),
      ).toEqual({ name: 'NAS', version: 3, inventory: '{"containers":[]}' });
      // Nothing is turned on by the upgrade.
      expect(db.prepare('SELECT COUNT(*) AS n FROM docker_push_state').get()).toEqual({ n: 0 });
      db.exec(
        "INSERT INTO docker_push_state(source_id) VALUES('s'); DELETE FROM docker_push_sources",
      );
      expect(db.prepare('SELECT COUNT(*) AS n FROM docker_push_state').get()).toEqual({ n: 0 });
      expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
    } finally {
      upgraded.close();
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

/** A database from before migration 0057, with two incidents, upgraded for `check`. */
async function withIncidentUpdatesUpgrade(
  check: (db: ReturnType<typeof getSqliteHandle>, appliedNow: number) => void,
) {
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const directory = mkdtempSync(join(tmpdir(), 'homora-incident-updates-migration-'));
  const path = join(directory, 'test.sqlite');
  try {
    const first = createDatabase(path);
    getSqliteHandle(first.db).exec(`
      DROP INDEX service_incidents_ended_idx;
      DROP INDEX service_uptime_rollup_hour_idx;
      ${UNDO_AUTO_APPROVALS}
      DROP TABLE smtp_settings;
      ${UNDO_AGENT_CHECKS}
      ${UNDO_INCIDENT_UPDATES}
      ${UNDO_HEARTBEATS} DELETE FROM __drizzle_migrations WHERE created_at >= 1796256257720;
      INSERT INTO monitors(id,name) VALUES (7,'NAS');
      INSERT INTO service_incidents(id,service_id,started_at,ended_at,reason,http_status,failed_checks)
        VALUES (1,7,1000,2000,'error-status',502,3),(2,7,3000,NULL,'no-response',NULL,1);
    `);
    first.close();
    const upgraded = createDatabase(path);
    try {
      check(getSqliteHandle(upgraded.db), upgraded.migrations.appliedNow);
    } finally {
      upgraded.close();
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

it('keeps every existing incident automatic when incident updates arrive', async () => {
  await withIncidentUpdatesUpgrade((db, appliedNow) => {
    expect(appliedNow).toBe(13 + LATER_MIGRATIONS);
    expect(
      db
        .prepare(
          'SELECT id,service_id,started_at,ended_at,reason,http_status,failed_checks,origin FROM service_incidents ORDER BY id',
        )
        .all(),
    ).toEqual([
      {
        id: 1,
        service_id: 7,
        started_at: 1000,
        ended_at: 2000,
        reason: 'error-status',
        http_status: 502,
        failed_checks: 3,
        origin: 'automatic',
      },
      {
        id: 2,
        service_id: 7,
        started_at: 3000,
        ended_at: null,
        reason: 'no-response',
        http_status: null,
        failed_checks: 1,
        origin: 'automatic',
      },
    ]);
    expect(db.prepare('SELECT COUNT(*) AS n FROM incident_updates').get()).toEqual({ n: 0 });
  });
});

it('allows one open reported incident per monitor and checks incident updates', async () => {
  await withIncidentUpdatesUpgrade((db) => {
    // An open automatic incident does not block a reported one; a second reported one is refused.
    const manual =
      "INSERT INTO service_incidents(service_id,started_at,reason,failed_checks,origin) VALUES(7,?,'manual',0,'manual')";
    db.prepare(manual).run(4000);
    expect(() => db.prepare(manual).run(5000)).toThrow(/UNIQUE/u);
    const insert = db.prepare(
      'INSERT INTO incident_updates(incident_id,phase,message,author,created_at) VALUES(?,?,?,?,?)',
    );
    insert.run(2, 'investigating', 'Looking into it', 'user:u1', 3500);
    expect(() => insert.run(2, 'fixed', 'x', 'user:u1', 1)).toThrow(/CHECK/u);
    expect(() => insert.run(2, 'monitoring', '', 'user:u1', 1)).toThrow(/CHECK/u);
    expect(() => insert.run(2, 'monitoring', 'x'.repeat(1001), 'user:u1', 1)).toThrow(/CHECK/u);
    // Updates go with their incident, and incidents with their monitor.
    db.exec('DELETE FROM monitors WHERE id=7');
    expect(db.prepare('SELECT COUNT(*) AS n FROM incident_updates').get()).toEqual({ n: 0 });
    expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
  });
});

/** A database at the schema before remote agent checks, with a source, its state and incidents. */
function createBeforeAgentChecks(path: string) {
  const first = createDatabase(path);
  const sqlite = getSqliteHandle(first.db);
  // Undo the agent checks migration and the later SMTP + index migrations.
  const latest = sqlite
    .prepare(
      `SELECT created_at AS at FROM __drizzle_migrations ORDER BY at DESC LIMIT 1 OFFSET ${11 + LATER_MIGRATIONS}`,
    )
    .get() as { at: number };
  sqlite.exec(`
      DROP INDEX service_incidents_ended_idx;
      DROP INDEX service_uptime_rollup_hour_idx;
      ${UNDO_AUTO_APPROVALS}
      DROP TABLE smtp_settings;
      ${UNDO_AGENT_CHECKS}
      INSERT INTO docker_push_sources(id,name,token_hash,created_at,received_at,inventory_version,inventory) VALUES('s','NAS','hash',1,2,3,'{"containers":[]}');
      INSERT INTO docker_push_state(source_id,payload,received_at) VALUES('s','{}',2);
      INSERT INTO measurement_incidents(started_at,ended_at,reason,failing,measured,monitors) VALUES(10,20,'no-response',4,5,'[]');
      INSERT INTO monitors(id,name,check_url) VALUES(7,'WAN','http://example.test');
      ${UNDO_HEARTBEATS} DELETE FROM __drizzle_migrations WHERE created_at >= ${latest.at};
    `);
  first.close();
}

it('adds remote agent checks without touching sources or measurement incidents', async () => {
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const directory = mkdtempSync(join(tmpdir(), 'homora-agent-checks-migration-'));
  const path = join(directory, 'test.sqlite');
  try {
    createBeforeAgentChecks(path);
    const upgraded = createDatabase(path);
    try {
      const db = getSqliteHandle(upgraded.db);
      expect(upgraded.migrations.appliedNow).toBe(12 + LATER_MIGRATIONS);
      expect(
        db
          .prepare(
            'SELECT name,inventory_version AS version,checks_received_at AS checks FROM docker_push_sources',
          )
          .get(),
      ).toEqual({ name: 'NAS', version: 3, checks: null });
      expect(db.prepare('SELECT payload FROM docker_push_state').get()).toEqual({ payload: '{}' });
      // Existing incidents were Homora's own: no measurer is recorded for them.
      expect(
        db.prepare('SELECT reason,failing,source_id AS sourceId FROM measurement_incidents').get(),
      ).toEqual({ reason: 'no-response', failing: 4, sourceId: null });
      expect(db.prepare('SELECT COUNT(*) AS n FROM agent_checks').get()).toEqual({ n: 0 });
      db.exec(`
        INSERT INTO agent_checks(source_id,key,name,type,interval) VALUES('s','nas-web','NAS web','http',60);
        INSERT INTO agent_monitors(monitor_id,source_id,key) VALUES(7,'s','nas-web');
      `);
      expect(db.prepare('SELECT reported FROM agent_checks').get()).toEqual({ reported: 1 });
      expect(() =>
        db.exec("INSERT INTO agent_monitors(monitor_id,source_id,key) VALUES(8,'s','nas-web')"),
      ).toThrow('UNIQUE');
      // Removing the source takes its checks and links with it; the monitor row is the app's job.
      db.exec("DELETE FROM docker_push_sources WHERE id='s'");
      expect(db.prepare('SELECT COUNT(*) AS n FROM agent_checks').get()).toEqual({ n: 0 });
      expect(db.prepare('SELECT COUNT(*) AS n FROM agent_monitors').get()).toEqual({ n: 0 });
      expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
    } finally {
      upgraded.close();
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

it('adds SMTP settings without changing existing notification channels', async () => {
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const directory = mkdtempSync(join(tmpdir(), 'homora-smtp-migration-'));
  const path = join(directory, 'test.sqlite');
  try {
    const first = createDatabase(path);
    const sqlite = getSqliteHandle(first.db);
    const latest = sqlite
      .prepare(
        `SELECT created_at AS at FROM __drizzle_migrations ORDER BY at DESC LIMIT 1 OFFSET ${10 + LATER_MIGRATIONS}`,
      )
      .get() as { at: number };
    sqlite.exec(`
      INSERT INTO notification_channels(name,type,secret,enabled,allow_private,include_url,created_at) VALUES('Existing','discord','sealed-placeholder',1,0,0,'2026-01-01');
      DROP INDEX service_incidents_ended_idx;
      DROP INDEX service_uptime_rollup_hour_idx;
      ${UNDO_AUTO_APPROVALS}
      DROP TABLE smtp_settings;
      ${UNDO_HEARTBEATS} DELETE FROM __drizzle_migrations WHERE created_at >= ${latest.at};
    `);
    first.close();
    const upgraded = createDatabase(path);
    try {
      const db = getSqliteHandle(upgraded.db);
      expect(upgraded.migrations.appliedNow).toBe(11 + LATER_MIGRATIONS);
      expect(db.prepare('SELECT name,type,secret FROM notification_channels').get()).toEqual({
        name: 'Existing',
        type: 'discord',
        secret: 'sealed-placeholder',
      });
      expect(db.prepare('SELECT COUNT(*) AS n FROM smtp_settings').get()).toEqual({ n: 0 });
      expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
    } finally {
      upgraded.close();
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

it('adds incident ended_at and uptime rollup hour indexes without touching existing rows', async () => {
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const directory = mkdtempSync(join(tmpdir(), 'homora-index-migration-'));
  const path = join(directory, 'test.sqlite');
  try {
    const first = createDatabase(path);
    const sqlite = getSqliteHandle(first.db);
    expect(sqlite.prepare('PRAGMA busy_timeout').get()).toEqual({ timeout: 5000 });
    const latest = sqlite
      .prepare(
        `SELECT created_at AS at FROM __drizzle_migrations ORDER BY at DESC LIMIT 1 OFFSET ${9 + LATER_MIGRATIONS}`,
      )
      .get() as { at: number };
    sqlite.exec(`
      INSERT INTO monitors(id,name) VALUES(101,'API');
      INSERT INTO service_incidents(id,service_id,started_at,ended_at,reason,failed_checks)
        VALUES(1,101,1000,2000,'no-response',2),(2,101,3000,NULL,'error-status',1);
      INSERT INTO service_uptime_rollup(service_id,hour,up,down,unknown)
        VALUES(101,3600000,59,1,0),(101,7200000,60,0,0);
      DROP INDEX service_incidents_ended_idx;
      DROP INDEX service_uptime_rollup_hour_idx;
      ${UNDO_AUTO_APPROVALS}
      ${UNDO_HEARTBEATS} DELETE FROM __drizzle_migrations WHERE created_at >= ${latest.at};
    `);
    first.close();
    const upgraded = createDatabase(path);
    try {
      const db = getSqliteHandle(upgraded.db);
      expect(upgraded.migrations.appliedNow).toBe(10 + LATER_MIGRATIONS);
      expect(
        db
          .prepare(
            'SELECT id,service_id,started_at,ended_at,reason FROM service_incidents ORDER BY id',
          )
          .all(),
      ).toEqual([
        { id: 1, service_id: 101, started_at: 1000, ended_at: 2000, reason: 'no-response' },
        { id: 2, service_id: 101, started_at: 3000, ended_at: null, reason: 'error-status' },
      ]);
      expect(
        db
          .prepare(
            'SELECT service_id,hour,up,down,unknown FROM service_uptime_rollup ORDER BY hour',
          )
          .all(),
      ).toEqual([
        { service_id: 101, hour: 3600000, up: 59, down: 1, unknown: 0 },
        { service_id: 101, hour: 7200000, up: 60, down: 0, unknown: 0 },
      ]);
      expect(
        db
          .prepare(
            "SELECT name FROM sqlite_master WHERE type='index' AND name IN ('service_incidents_ended_idx','service_uptime_rollup_hour_idx') ORDER BY name",
          )
          .all(),
      ).toEqual([
        { name: 'service_incidents_ended_idx' },
        { name: 'service_uptime_rollup_hour_idx' },
      ]);
      expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
    } finally {
      upgraded.close();
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

it('adds capacity storage without changing existing monitors or incidents', async () => {
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const directory = mkdtempSync(join(tmpdir(), 'homora-capacity-migration-'));
  const path = join(directory, 'test.sqlite');
  try {
    const first = createDatabase(path);
    const db = getSqliteHandle(first.db);
    db.exec(`
      INSERT INTO monitors(id,name) VALUES(101,'Existing service');
      INSERT INTO service_incidents(id,service_id,started_at,reason,failed_checks)
        VALUES(1,101,123,'no-response',2);
      ${UNDO_HEARTBEATS}
      ${UNDO_CAPACITY}
      DELETE FROM __drizzle_migrations WHERE created_at >= (SELECT created_at FROM __drizzle_migrations ORDER BY created_at DESC LIMIT 1 OFFSET ${7 + LATER_MIGRATIONS});
    `);
    first.close();
    const upgraded = createDatabase(path);
    try {
      const sqlite = getSqliteHandle(upgraded.db);
      expect(upgraded.migrations.appliedNow).toBe(8 + LATER_MIGRATIONS);
      expect(sqlite.prepare('SELECT name FROM monitors WHERE id=101').get()).toEqual({
        name: 'Existing service',
      });
      expect(
        sqlite.prepare('SELECT started_at, reason FROM service_incidents WHERE id=1').get(),
      ).toEqual({ started_at: 123, reason: 'no-response' });
      expect(sqlite.prepare('SELECT COUNT(*) AS n FROM capacity_series').get()).toEqual({ n: 0 });
      expect(sqlite.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
    } finally {
      upgraded.close();
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

it('adds heartbeat tables without changing existing monitors or incidents', async () => {
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const directory = mkdtempSync(join(tmpdir(), 'homora-heartbeat-upgrade-'));
  const path = join(directory, 'test.sqlite');
  try {
    const first = createDatabase(path);
    const db = getSqliteHandle(first.db);
    db.exec(`
      INSERT INTO monitors(id,name,check_url) VALUES(100,'Example','https://example.test');
      INSERT INTO services(id,url,category,description) VALUES(100,'https://example.test/','Lab','Existing card');
      INSERT INTO service_incidents(id,service_id,started_at,reason) VALUES(10,100,123,'no-response');
      ${UNDO_HEARTBEATS} DELETE FROM __drizzle_migrations WHERE id IN (SELECT id FROM __drizzle_migrations ORDER BY created_at DESC LIMIT ${6 + LATER_MIGRATIONS});
    `);
    first.close();
    const upgraded = createDatabase(path);
    try {
      const sqlite = getSqliteHandle(upgraded.db);
      expect(upgraded.migrations.appliedNow).toBe(6 + LATER_MIGRATIONS);
      expect(sqlite.prepare('SELECT name,check_url FROM monitors WHERE id=100').get()).toEqual({
        name: 'Example',
        check_url: 'https://example.test',
      });
      expect(
        sqlite.prepare('SELECT started_at,reason FROM service_incidents WHERE id=10').get(),
      ).toEqual({
        started_at: 123,
        reason: 'no-response',
      });
      expect(
        sqlite.prepare('SELECT url,category,description FROM services WHERE id=100').get(),
      ).toEqual({
        url: 'https://example.test/',
        category: 'Lab',
        description: 'Existing card',
      });
      expect(sqlite.prepare('SELECT COUNT(*) AS n FROM heartbeats').get()).toEqual({ n: 0 });
      assertHeartbeatLinkDeletion(sqlite);
      expect(sqlite.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
    } finally {
      upgraded.close();
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

it('adds the connectivity reference flag without changing monitors, settings or history', async () => {
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const directory = mkdtempSync(join(tmpdir(), 'homora-connectivity-migration-'));
  const path = join(directory, 'test.sqlite');
  try {
    const first = createDatabase(path);
    const sqlite = getSqliteHandle(first.db);
    sqlite.exec(`
      INSERT INTO monitors(id,name,check_url,is_public) VALUES
        (101,'Card',NULL,1),
        (102,'Probe','http://wan.example/',0);
      INSERT INTO services(id,url,category,description) VALUES (101,'https://example.test/','Media','Kept');
      INSERT INTO service_monitor_settings(service_id,failure_threshold,recovery_threshold,degraded_latency_ms)
        VALUES (101,3,2,800),(102,1,1,NULL);
      INSERT INTO service_incidents(id,service_id,started_at,reason,failed_checks)
        VALUES (10,101,123,'no-response',2);
      INSERT INTO service_observation_history(service_id,signature,observed_at,observation)
        VALUES (102,'sig',1,'{"status":"unavailable"}');
      ${UNDO_CONNECTIVITY}
      DROP TABLE device_review_tokens;
      DROP INDEX monitors_public_slug_unique;
      ALTER TABLE monitors DROP COLUMN public_slug;
      DROP TABLE inventory_stoppages;
      ${UNDO_DEVICES}
      DELETE FROM __drizzle_migrations WHERE id IN (
        SELECT id FROM __drizzle_migrations ORDER BY created_at DESC LIMIT 14
      );
    `);
    first.close();
    const upgraded = createDatabase(path);
    try {
      const db = getSqliteHandle(upgraded.db);
      expect(upgraded.migrations.appliedNow).toBe(14);
      expect(
        db
          .prepare(
            'SELECT id,name,check_url,is_public,connectivity_reference FROM monitors ORDER BY id',
          )
          .all(),
      ).toEqual([
        { id: 101, name: 'Card', check_url: null, is_public: 1, connectivity_reference: 0 },
        {
          id: 102,
          name: 'Probe',
          check_url: 'http://wan.example/',
          is_public: 0,
          connectivity_reference: 0,
        },
      ]);
      expect(
        db
          .prepare(
            'SELECT service_id,failure_threshold,recovery_threshold,degraded_latency_ms FROM service_monitor_settings ORDER BY service_id',
          )
          .all(),
      ).toEqual([
        { service_id: 101, failure_threshold: 3, recovery_threshold: 2, degraded_latency_ms: 800 },
        { service_id: 102, failure_threshold: 1, recovery_threshold: 1, degraded_latency_ms: null },
      ]);
      expect(
        db
          .prepare('SELECT started_at,reason,failed_checks FROM service_incidents WHERE id=10')
          .get(),
      ).toEqual({ started_at: 123, reason: 'no-response', failed_checks: 2 });
      expect(
        db.prepare('SELECT signature,observation FROM service_observation_history').get(),
      ).toEqual({ signature: 'sig', observation: '{"status":"unavailable"}' });
      expect(db.prepare('SELECT url,description FROM services WHERE id=101').get()).toEqual({
        url: 'https://example.test/',
        description: 'Kept',
      });
      expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
    } finally {
      upgraded.close();
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

it('keeps a connectivity reference across a SQLite backup', async () => {
  const { backup, DatabaseSync } = await import('node:sqlite');
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const directory = mkdtempSync(join(tmpdir(), 'homora-connectivity-backup-'));
  const source = createDatabase(':memory:');
  const db = getSqliteHandle(source.db);
  try {
    db.exec(`
      INSERT INTO monitors(id,name,check_url,connectivity_reference) VALUES
        (1,'Card',NULL,0),
        (2,'WAN','http://wan.example',1);
      INSERT INTO services(id,url,category,description) VALUES (1,'https://example.test/','Home','');
    `);
    const path = join(directory, 'backup.sqlite');
    await backup(db, path);
    const restored = new DatabaseSync(path);
    try {
      expect(
        restored
          .prepare('SELECT id,connectivity_reference AS reference FROM monitors ORDER BY id')
          .all(),
      ).toEqual([
        { id: 1, reference: 0 },
        { id: 2, reference: 1 },
      ]);
      expect(restored.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
    } finally {
      restored.close();
    }
  } finally {
    source.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

function assertHeartbeatLinkDeletion(sqlite: ReturnType<typeof getSqliteHandle>) {
  sqlite.exec(`
        INSERT INTO monitors(id,name,check_type) VALUES(101,'Job','heartbeat');
        INSERT INTO heartbeats(monitor_id,service_id,schedule,timezone,tolerance_ms,token_hash,activated_at,evaluated_at,next_at)
        VALUES(101,100,'{}','UTC',0,'hash',0,0,1);
        DELETE FROM services WHERE id=100;
      `);
  expect(sqlite.prepare('SELECT service_id FROM heartbeats WHERE monitor_id=101').get()).toEqual({
    service_id: null,
  });
}

it('upgrades public monitors with opaque slugs while preserving data', async () => {
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const directory = mkdtempSync(join(tmpdir(), 'homora-badge-upgrade-'));
  const path = join(directory, 'db.sqlite');
  try {
    const first = createDatabase(path);
    const sqlite = getSqliteHandle(first.db);
    sqlite.exec(`INSERT INTO monitors(id,name,is_public) VALUES (1,'Shared',1),(2,'Private',0);
      DROP TABLE device_review_tokens;
      DROP INDEX monitors_public_slug_unique;
      ALTER TABLE monitors DROP COLUMN public_slug;
      ${UNDO_DEVICES}
      DELETE FROM __drizzle_migrations WHERE id IN (SELECT id FROM __drizzle_migrations ORDER BY created_at DESC LIMIT 12);`);
    first.close();
    const upgraded = createDatabase(path);
    try {
      const db = getSqliteHandle(upgraded.db);
      const rows = db
        .prepare('SELECT id,name,is_public,public_slug FROM monitors ORDER BY id')
        .all();
      expect(rows[0]).toMatchObject({
        id: 1,
        name: 'Shared',
        is_public: 1,
        public_slug: expect.stringMatching(/^[0-9a-f]{32}$/),
      });
      expect(rows[1]).toEqual({ id: 2, name: 'Private', is_public: 0, public_slug: null });
      expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
      expect(upgraded.migrations.appliedNow).toBe(12);
    } finally {
      upgraded.close();
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

it('adds review credentials without changing existing device tokens or monitors', async () => {
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const directory = mkdtempSync(join(tmpdir(), 'homora-review-upgrade-'));
  const path = join(directory, 'db.sqlite');
  try {
    const previous = createDatabase(path);
    const old = getSqliteHandle(previous.db);
    old.exec(`INSERT INTO device_tokens(id,name,token_hash,created_at) VALUES('d1','Phone','read-hash',1);
      INSERT INTO monitors(id,name) VALUES(1,'Existing');
      DROP TABLE device_review_tokens;
      ${UNDO_DEVICES}
      DELETE FROM __drizzle_migrations WHERE id IN (SELECT id FROM __drizzle_migrations ORDER BY created_at DESC LIMIT 11);`);
    previous.close();
    const upgraded = createDatabase(path);
    try {
      const db = getSqliteHandle(upgraded.db);
      expect(upgraded.migrations.appliedNow).toBe(11);
      expect(db.prepare('SELECT id,name,token_hash FROM device_tokens').all()).toEqual([
        { id: 'd1', name: 'Phone', token_hash: 'read-hash' },
      ]);
      expect(db.prepare('SELECT id,name FROM monitors').all()).toEqual([
        { id: 1, name: 'Existing' },
      ]);
      expect(db.prepare('SELECT count(*) AS n FROM device_review_tokens').get()).toEqual({ n: 0 });
      expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
    } finally {
      upgraded.close();
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
