import { createDatabase, getSqliteHandle } from '@homora/db';
import { expect, it } from 'vitest';
import { createAlertDecisionReader } from './alert-decisions.js';

it('lists the reason for suppression without exposing a manual incident message', () => {
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  try {
    const event = {
      event: 'reported',
      service: { id: 1, name: 'API' },
      status: null,
      reason: 'manual',
      httpStatus: null,
      latencyMs: null,
      at: '2026-01-01T00:00:00.000Z',
      phase: 'investigating',
      message: 'private note',
    };
    db.prepare(`INSERT INTO alert_decisions(event,event_type,severity,monitor_id,rule_id,silence_id,outcome,created_at)
      VALUES(?,'reported','warning',1,3,4,'suppressed',100)`).run(JSON.stringify(event));
    const result = createAlertDecisionReader(db)(20);
    expect(result.items).toEqual([
      {
        id: 1,
        eventType: 'reported',
        serviceName: 'API',
        severity: 'warning',
        monitorId: 1,
        groupId: null,
        ruleId: 3,
        silenceId: 4,
        openingDecisionId: null,
        outcome: 'suppressed',
        createdAt: 100,
      },
    ]);
    expect(JSON.stringify(result)).not.toContain('private note');
  } finally {
    database.close();
  }
});
