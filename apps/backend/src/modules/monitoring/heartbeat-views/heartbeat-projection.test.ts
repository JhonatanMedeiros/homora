import { expect, it } from 'vitest';
import {
  createDatabase,
  getSqliteHandle,
  heartbeatConditions,
  heartbeats,
  monitors,
  syncDatabase,
} from '@homora/db';
import { createIncidentStore } from '../incidents/incidents.js';
import { createMonitorView } from '../monitor-view.js';

it('projects active conditions without exposing credentials and keeps uptime unknown', () => {
  const database = createDatabase(':memory:');
  try {
    const db = getSqliteHandle(database.db);
    const orm = syncDatabase(db);
    const monitor = orm
      .insert(monitors)
      .values({ name: 'Backup', checkType: 'heartbeat', isPublic: true })
      .returning()
      .get();
    orm
      .insert(heartbeats)
      .values({
        monitorId: monitor.id,
        schedule: '{}',
        timezone: 'UTC',
        toleranceMs: 0,
        tokenHash: 'not-a-token',
        activatedAt: 0,
        evaluatedAt: 0,
        nextAt: 100,
      })
      .run();
    orm
      .insert(heartbeatConditions)
      .values({
        monitorId: monitor.id,
        kind: 'missed',
        key: 'schedule',
        startedAt: 50,
        effectiveAt: 50,
      })
      .run();
    const view = createMonitorView(db, { incidents: createIncidentStore(db) });
    const result = view.list({ audience: 'public', now: 100 });
    expect(result.monitors).toMatchObject([
      {
        id: monitor.id,
        state: { status: 'unavailable', reason: 'heartbeat-missed' },
        uptime: { recentPct: null, daysPct: null },
      },
    ]);
    expect(JSON.stringify(result)).not.toContain('not-a-token');
  } finally {
    database.close();
  }
});
