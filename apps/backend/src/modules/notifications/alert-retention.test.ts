import { createDatabase, getSqliteHandle } from '@homora/db';
import { expect, it } from 'vitest';
import {
  pruneAlertDeliveryHistory,
  removedAlertDeliveries,
  removedAlertHistory,
} from './alert-retention.js';

it('prunes terminal history in batches without removing pending work or an opening needed by recovery', () => {
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  try {
    db.exec(`INSERT INTO alert_decisions(id,event,event_type,severity,outcome,created_at) VALUES
      (1,'{}','down','critical','routed',1),(2,'{}','up','info','routed',2);
      UPDATE alert_decisions SET opening_decision_id=1 WHERE id=2;
      INSERT INTO alert_delivery_jobs(id,channel_id,event,state,due_at,created_at,finished_at,decision_id) VALUES
      (1,1,'{}','accepted',1,1,2,1),(2,1,'{}','pending',1,1,NULL,2),
      (3,2,'{}','failed',1,1,2,NULL),(4,3,'{}','pending',1,1,NULL,NULL);
      INSERT INTO alert_delivery_attempts(job_id,attempted_at,result) VALUES(3,1,'failed');`);
    expect(pruneAlertDeliveryHistory(db, 1000, { maxAgeMs: 10, maxEntries: 1 })).toBe(1);
    expect(db.prepare('SELECT id FROM alert_delivery_jobs ORDER BY id').all()).toEqual([
      { id: 1 },
      { id: 2 },
      { id: 4 },
    ]);
    expect(db.prepare('SELECT COUNT(*) AS n FROM alert_delivery_attempts').get()).toEqual({ n: 0 });
    expect(removedAlertDeliveries(db)).toBe(1);
    expect(db.prepare('SELECT COUNT(*) AS n FROM alert_decisions').get()).toEqual({ n: 2 });
    db.prepare("UPDATE alert_delivery_jobs SET state='accepted',finished_at=5 WHERE id=2").run();
    expect(pruneAlertDeliveryHistory(db, 1000, { maxAgeMs: 10, maxEntries: 1 })).toBe(2);
    expect(removedAlertDeliveries(db)).toBe(3);
    expect(db.prepare('SELECT COUNT(*) AS n FROM alert_decisions').get()).toEqual({ n: 0 });
    expect(removedAlertHistory(db).decisions).toBe(2);
    expect(db.prepare('SELECT id FROM alert_delivery_jobs').all()).toEqual([{ id: 4 }]);
  } finally {
    database.close();
  }
});
