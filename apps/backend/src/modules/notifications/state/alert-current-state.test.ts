import { createDatabase, getSqliteHandle } from '@homora/db';
import { expect, it } from 'vitest';
import { recoveryIsObsolete } from './alert-current-state.js';

it('treats a delayed recovery as obsolete when the same monitor is down again', () => {
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  try {
    db.exec(
      'INSERT INTO monitors(id,name) VALUES(1,\'Probe\'); INSERT INTO notification_states(service_id,state) VALUES(1,\'{"status":"unavailable"}\')',
    );
    expect(
      recoveryIsObsolete(db, {
        event: 'up',
        service: { id: 1, name: 'Probe' },
        status: 'available',
        reason: 'responding',
        httpStatus: null,
        latencyMs: null,
        at: '2026-01-01T00:00:00Z',
      }),
    ).toBe(true);
    db.prepare("UPDATE notification_states SET state='not-json' WHERE service_id=1").run();
    expect(
      recoveryIsObsolete(db, {
        event: 'up',
        service: { id: 1, name: 'Probe' },
        status: 'available',
        reason: 'responding',
        httpStatus: null,
        latencyMs: null,
        at: '2026-01-01T00:00:00Z',
      }),
    ).toBe(false);
  } finally {
    database.close();
  }
});
