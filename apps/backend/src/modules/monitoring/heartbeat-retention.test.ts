import { expect, it } from 'vitest';
import { asc } from 'drizzle-orm';
import {
  heartbeatConditions,
  heartbeatEvents,
  heartbeatOccurrences,
  heartbeatRuns,
} from '@homora/db';
import { pruneHeartbeatHistory } from './heartbeat-retention.js';
import { heartbeatTestFixture } from './heartbeat-test-fixture.js';

it('bounds event history while retaining old runs with active conditions', () => {
  const { database, sqlite: db, orm, monitor } = heartbeatTestFixture();
  try {
    const now = 31 * 24 * 60 * 60_000;
    populateRetentionHistory(orm, monitor.id, now);
    pruneHeartbeatHistory(db, monitor.id, now, 2);
    expect(
      orm
        .select({ eventId: heartbeatEvents.eventId })
        .from(heartbeatEvents)
        .orderBy(asc(heartbeatEvents.id))
        .all(),
    ).toEqual([{ eventId: 'two' }, { eventId: 'three' }]);
    expect(orm.select({ runId: heartbeatRuns.runId }).from(heartbeatRuns).all()).toEqual([
      { runId: 'active-failure' },
    ]);
    expect(orm.select().from(heartbeatConditions).all()).toHaveLength(1);
  } finally {
    database.close();
  }
});

function populateRetentionHistory(
  orm: ReturnType<typeof heartbeatTestFixture>['orm'],
  monitorId: number,
  now: number,
) {
  for (const [eventId, receivedAt] of [
    ['old', 0],
    ['one', now - 2],
    ['two', now - 1],
    ['three', now],
  ] as const)
    orm
      .insert(heartbeatEvents)
      .values({
        monitorId: monitorId,
        eventId,
        fingerprint: 'hash',
        type: 'signal',
        receivedAt,
        occurredAt: receivedAt,
      })
      .run();
  for (const runId of ['active-failure', 'closed'])
    orm
      .insert(heartbeatRuns)
      .values({
        monitorId: monitorId,
        runId,
        startedAt: 0,
        deadline: 1,
        finishedAt: 2,
        outcome: 'failure',
      })
      .run();
  orm
    .insert(heartbeatConditions)
    .values({
      monitorId: monitorId,
      kind: 'failure',
      key: 'run:active-failure',
      startedAt: 2,
      effectiveAt: 2,
    })
    .run();
}

it('prunes abandoned occurrences from old generations without dropping a current pending deadline', () => {
  const { database, sqlite, orm, monitor } = heartbeatTestFixture();
  try {
    orm
      .insert(heartbeatOccurrences)
      .values([
        { monitorId: monitor.id, generation: 0, scheduledAt: 0, acceptsFrom: 0, deadline: 1 },
        { monitorId: monitor.id, generation: 1, scheduledAt: 0, acceptsFrom: 0, deadline: 1 },
      ])
      .run();
    pruneHeartbeatHistory(sqlite, monitor.id, 31 * 24 * 60 * 60_000);
    expect(
      orm.select({ generation: heartbeatOccurrences.generation }).from(heartbeatOccurrences).all(),
    ).toEqual([{ generation: 1 }]);
  } finally {
    database.close();
  }
});
