import { createDatabase, getSqliteHandle } from '@homora/db';
import { expect, it } from 'vitest';
import { createAlertFollowUpReader } from './alert-follow-up-reader.js';

it('exposes a bounded history without event payloads or channel secrets', () => {
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  try {
    const event = {
      event: 'down',
      service: { id: 1, name: 'Probe' },
      status: 'unavailable',
      reason: 'no-response',
      httpStatus: null,
      latencyMs: null,
      at: '2026-01-01T00:00:00Z',
    };
    db.exec(
      "INSERT INTO notification_channels(id,name,type,secret,created_at) VALUES(1,'Channel','webhook','sealed-placeholder','2026-01-01')",
    );
    db.prepare(
      "INSERT INTO alert_decisions(id,event,event_type,severity,outcome,created_at) VALUES(1,?,'down','critical','routed',1)",
    ).run(JSON.stringify(event));
    db.exec(
      "INSERT INTO alert_follow_ups(decision_id,channel_id,step,occurrence,kind,deadline_at,next_attempt_at) VALUES(1,1,0,0,'reminder',1,1),(1,1,0,1,'reminder',2,2),(1,1,0,2,'reminder',3,3)",
    );
    const read = createAlertFollowUpReader(db);
    const first = read(1);
    expect(first.items).toMatchObject([
      { serviceName: 'Probe', kind: 'reminder', occurrence: 2, state: 'pending' },
    ]);
    expect(first.nextBefore).toBe(3);
    expect(read(1, first.nextBefore!).items).toMatchObject([{ occurrence: 1 }]);
    expect(JSON.stringify(read(10))).not.toContain('sealed-placeholder');
  } finally {
    database.close();
  }
});
