import { expect, it } from 'vitest';
import { serviceIncidents } from '@homora/db';
import { heartbeatTestFixture } from './heartbeat-test-fixture.js';
import { reconcileHeartbeatIncident, resolveHeartbeatIncident } from './heartbeat-incidents.js';

it('maintains one incident through multiple causes and preserves real state after manual resolution', () => {
  const { database, sqlite, orm, monitor } = heartbeatTestFixture();
  try {
    const missed = {
      kind: 'missed' as const,
      key: '1',
      startedAt: 100,
      occurrenceAt: 100,
      effectiveAt: 100,
    };
    const failure = {
      kind: 'failure' as const,
      key: 'run:a',
      startedAt: 101,
      occurrenceAt: null,
      effectiveAt: 101,
    };
    expect(reconcileHeartbeatIncident(sqlite, monitor.id, [missed], 110)).toMatchObject({
      kind: 'down',
      startedAt: 100,
    });
    expect(reconcileHeartbeatIncident(sqlite, monitor.id, [missed, failure], 111)).toBeNull();
    expect(resolveHeartbeatIncident(sqlite, monitor.id, 'user:test', 112)).toBe(true);
    expect(reconcileHeartbeatIncident(sqlite, monitor.id, [failure], 113)).toBeNull();
    expect(reconcileHeartbeatIncident(sqlite, monitor.id, [], 114)).toBeNull();
    expect(reconcileHeartbeatIncident(sqlite, monitor.id, [failure], 115)).toMatchObject({
      kind: 'down',
    });
    expect(reconcileHeartbeatIncident(sqlite, monitor.id, [], 116)).toMatchObject({
      kind: 'up',
      endedAt: 116,
    });
    const incidents = orm.select().from(serviceIncidents).all();
    expect(incidents.map(({ startedAt, endedAt }) => ({ startedAt, endedAt }))).toEqual([
      { startedAt: 100, endedAt: 112 },
      { startedAt: 101, endedAt: 116 },
    ]);
  } finally {
    database.close();
  }
});
