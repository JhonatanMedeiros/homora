import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import {
  and,
  count as sqlCount,
  eq,
  gt,
  gte,
  inArray,
  lt,
  lte,
  max,
  notExists,
  or,
  sql,
} from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import {
  alertDeliveryJobs,
  alertDeliveryAttempts,
  alertFollowUps,
  alertGroups,
  syncDatabase,
} from '@homora/db';
import { alertScheduleSchema, type AlertSchedule } from '@homora/contracts';
import type { NotificationEvent } from './notification-transitions.js';

export const DELIVERY_MAX_ATTEMPTS = 5;
export const DELIVERY_MAX_AGE_MS = 24 * 60 * 60_000;
const MAX_PENDING = 10_000;
export class ChannelTestRateLimitError extends Error {}

import { notificationEventSchema } from './alert-event-schema.js';
import { refreshFollowUpOutcomes } from './alert-follow-up-cancel.js';
import { readAlertRestorePause } from './alert-restore.js';
import { nextDeliveryWake } from './alert-delivery-wake.js';
export { notificationEventSchema } from './alert-event-schema.js';
export { readAlertRestorePause } from './alert-restore.js';
export {
  DEFAULT_ALERT_RETENTION,
  pruneAlertDeliveryHistory,
  type AlertRetentionPolicy,
} from './alert-retention.js';
export { recordAlertSource } from './alert-source-events.js';

const jobRow = z.object({
  id: z.number(),
  channel_id: z.number(),
  event: z.string(),
  attempts: z.number(),
  created_at: z.number(),
  first_attempt_at: z.number().nullable(),
  schedule: z.string().nullable(),
  group_id: z.number().nullable(),
  follow_up_id: z.number().nullable(),
  decision_id: z.number().nullable(),
  kind: z.enum(['event', 'test', 'retry']),
});
export type DeliveryJob = {
  id: number;
  channelId: number;
  event: NotificationEvent;
  attempts: number;
  createdAt: number;
  firstAttemptAt: number;
  schedule: AlertSchedule | null;
  groupId: number | null;
  followUpId: number | null;
  decisionId: number | null;
  token: string;
  kind: 'event' | 'test' | 'retry';
};

function enqueue(
  db: DatabaseSync,
  channelId: number,
  event: NotificationEvent,
  now: number,
  decisionId: number | null = null,
  dueAt: number = now,
  schedule: AlertSchedule | null = null,
  groupId: number | null = null,
  followUpId: number | null = null,
) {
  const validated = notificationEventSchema.parse(event);
  const database = syncDatabase(db);
  const count = database
    .select({ n: sqlCount() })
    .from(alertDeliveryJobs)
    .where(inArray(alertDeliveryJobs.state, ['pending', 'sending']))
    .get()!;
  if (count.n >= MAX_PENDING) throw new Error('Notification queue full');
  const saved = database
    .insert(alertDeliveryJobs)
    .values({
      channelId,
      event: JSON.stringify(validated),
      dueAt,
      createdAt: now,
      decisionId,
      schedule: schedule ? JSON.stringify(alertScheduleSchema.parse(schedule)) : null,
      groupId,
      followUpId,
    })
    .run();
  return Number(saved.lastInsertRowid);
}

function startTest(
  db: DatabaseSync,
  channelId: number,
  event: NotificationEvent,
  now: number,
): DeliveryJob {
  const valid = notificationEventSchema.parse(event);
  const token = randomUUID();
  db.exec('BEGIN IMMEDIATE');
  try {
    if (readAlertRestorePause(db)) throw new Error('Alert delivery paused after restore');
    const database = syncDatabase(db);
    const recent = database
      .select({ n: sqlCount() })
      .from(alertDeliveryJobs)
      .where(
        and(
          eq(alertDeliveryJobs.kind, 'test'),
          eq(alertDeliveryJobs.channelId, channelId),
          gt(alertDeliveryJobs.createdAt, now - 60_000),
        ),
      )
      .get()!;
    if (recent.n >= 5) throw new ChannelTestRateLimitError();
    const result = database
      .insert(alertDeliveryJobs)
      .values({
        channelId,
        event: JSON.stringify(valid),
        kind: 'test',
        state: 'testing',
        attempts: 1,
        dueAt: now,
        createdAt: now,
        leaseToken: token,
        leaseUntil: now + 60_000,
      })
      .run();
    const id = Number(result.lastInsertRowid);
    database
      .insert(alertDeliveryAttempts)
      .values({ jobId: id, attemptedAt: now, result: 'sending' })
      .run();
    db.exec('COMMIT');
    return {
      id,
      channelId,
      event: valid,
      attempts: 1,
      createdAt: now,
      firstAttemptAt: now,
      schedule: null,
      groupId: null,
      followUpId: null,
      decisionId: null,
      token,
      kind: 'test',
    };
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function expireLeases(db: DatabaseSync, now: number) {
  const database = syncDatabase(db);
  const expired = database
    .select({ id: alertDeliveryJobs.id })
    .from(alertDeliveryJobs)
    .where(
      and(
        inArray(alertDeliveryJobs.state, ['sending', 'testing']),
        lte(alertDeliveryJobs.leaseUntil, now),
      ),
    );
  database
    .update(alertDeliveryAttempts)
    .set({ result: 'uncertain', error: 'Delivery outcome unknown' })
    .where(
      and(
        eq(alertDeliveryAttempts.result, 'sending'),
        inArray(alertDeliveryAttempts.jobId, expired),
      ),
    )
    .run();
  database
    .update(alertDeliveryJobs)
    .set({
      state: 'uncertain',
      finishedAt: now,
      lastError: 'Delivery outcome unknown',
      leaseToken: null,
      leaseUntil: null,
    })
    .where(and(eq(alertDeliveryJobs.state, 'testing'), lte(alertDeliveryJobs.leaseUntil, now)))
    .run();
  const exhausted = or(
    gte(alertDeliveryJobs.attempts, DELIVERY_MAX_ATTEMPTS),
    lte(alertDeliveryJobs.firstAttemptAt, now - DELIVERY_MAX_AGE_MS),
  );
  database
    .update(alertDeliveryJobs)
    .set({
      state: sql`case when ${exhausted} then 'uncertain' else 'pending' end`,
      finishedAt: sql`case when ${exhausted} then ${now} else null end`,
      lastError: 'Delivery outcome unknown',
      leaseToken: null,
      leaseUntil: null,
    })
    .where(and(eq(alertDeliveryJobs.state, 'sending'), lte(alertDeliveryJobs.leaseUntil, now)))
    .run();
  database
    .update(alertDeliveryJobs)
    .set({ state: 'failed', finishedAt: now, lastError: 'Delivery expired' })
    .where(
      and(
        eq(alertDeliveryJobs.state, 'pending'),
        or(
          lte(alertDeliveryJobs.firstAttemptAt, now - DELIVERY_MAX_AGE_MS),
          gte(alertDeliveryJobs.attempts, DELIVERY_MAX_ATTEMPTS),
        ),
      ),
    )
    .run();
}

function finishPausedClaim(db: DatabaseSync): undefined {
  db.exec('COMMIT');
}

function claimedJob(job: z.infer<typeof jobRow>, now: number, token: string): DeliveryJob {
  return {
    id: job.id,
    channelId: job.channel_id,
    event: notificationEventSchema.parse(JSON.parse(job.event) as unknown),
    attempts: job.attempts + 1,
    createdAt: job.created_at,
    firstAttemptAt: job.first_attempt_at ?? now,
    schedule:
      job.schedule === null ? null : alertScheduleSchema.parse(JSON.parse(job.schedule) as unknown),
    groupId: job.group_id,
    followUpId: job.follow_up_id,
    decisionId: job.decision_id,
    token,
    kind: job.kind,
  };
}

function claim(db: DatabaseSync, now: number, leaseMs: number): DeliveryJob | undefined {
  db.exec('BEGIN IMMEDIATE');
  try {
    if (readAlertRestorePause(db)) return finishPausedClaim(db);
    expireLeases(db, now);
    refreshFollowUpOutcomes(db, now);
    const database = syncDatabase(db);
    const active = alias(alertDeliveryJobs, 'active');
    const earlier = alias(alertDeliveryJobs, 'earlier');
    const raw = database
      .select({
        id: alertDeliveryJobs.id,
        channel_id: alertDeliveryJobs.channelId,
        event: alertDeliveryJobs.event,
        attempts: alertDeliveryJobs.attempts,
        created_at: alertDeliveryJobs.createdAt,
        first_attempt_at: alertDeliveryJobs.firstAttemptAt,
        schedule: alertDeliveryJobs.schedule,
        group_id: alertDeliveryJobs.groupId,
        follow_up_id: alertDeliveryJobs.followUpId,
        decision_id: alertDeliveryJobs.decisionId,
        kind: alertDeliveryJobs.kind,
      })
      .from(alertDeliveryJobs)
      .where(
        and(
          eq(alertDeliveryJobs.state, 'pending'),
          lte(alertDeliveryJobs.dueAt, now),
          notExists(
            database
              .select({ id: active.id })
              .from(active)
              .where(
                and(eq(active.channelId, alertDeliveryJobs.channelId), eq(active.state, 'sending')),
              ),
          ),
          notExists(
            database
              .select({ id: earlier.id })
              .from(earlier)
              .where(
                and(
                  eq(earlier.channelId, alertDeliveryJobs.channelId),
                  eq(earlier.state, 'pending'),
                  lt(earlier.id, alertDeliveryJobs.id),
                ),
              ),
          ),
        ),
      )
      .orderBy(alertDeliveryJobs.dueAt, alertDeliveryJobs.id)
      .limit(1)
      .get();
    if (!raw) {
      db.exec('COMMIT');
      return undefined;
    }
    const job = jobRow.parse(raw);
    const token = randomUUID();
    const claimed = claimedJob(job, now, token);
    database
      .update(alertDeliveryJobs)
      .set({
        state: 'sending',
        attempts: sql`${alertDeliveryJobs.attempts} + 1`,
        firstAttemptAt: sql`coalesce(${alertDeliveryJobs.firstAttemptAt}, ${now})`,
        leaseToken: token,
        leaseUntil: now + leaseMs,
      })
      .where(eq(alertDeliveryJobs.id, job.id))
      .run();
    if (job.group_id !== null)
      database
        .update(alertGroups)
        .set({ state: 'closed' })
        .where(eq(alertGroups.id, job.group_id))
        .run();
    database
      .insert(alertDeliveryAttempts)
      .values({ jobId: job.id, attemptedAt: now, result: 'sending' })
      .run();
    db.exec('COMMIT');
    return claimed;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function finish(
  db: DatabaseSync,
  job: DeliveryJob,
  now: number,
  result: 'accepted' | 'failed' | 'cancelled',
  error: string | null,
  retryAt?: number,
  silenceId?: number,
) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const database = syncDatabase(db);
    const update = database
      .update(alertDeliveryJobs)
      .set({
        state: retryAt === undefined ? result : 'pending',
        dueAt: retryAt ?? now,
        finishedAt: retryAt === undefined ? now : null,
        lastError: error,
        silencedBy: silenceId ?? null,
        leaseToken: null,
        leaseUntil: null,
      })
      .where(
        and(
          eq(alertDeliveryJobs.id, job.id),
          inArray(alertDeliveryJobs.state, ['sending', 'testing']),
          eq(alertDeliveryJobs.leaseToken, job.token),
        ),
      )
      .run();
    if (update.changes && retryAt === undefined && job.followUpId !== null)
      database
        .update(alertFollowUps)
        .set({ state: result === 'accepted' ? 'delivered' : result, reason: error })
        .where(and(eq(alertFollowUps.id, job.followUpId), eq(alertFollowUps.state, 'queued')))
        .run();
    if (update.changes) {
      const latest = database
        .select({ id: max(alertDeliveryAttempts.id) })
        .from(alertDeliveryAttempts)
        .where(
          and(eq(alertDeliveryAttempts.jobId, job.id), eq(alertDeliveryAttempts.result, 'sending')),
        );
      database
        .update(alertDeliveryAttempts)
        .set({ result, error })
        .where(eq(alertDeliveryAttempts.id, latest))
        .run();
    }
    db.exec('COMMIT');
    return update.changes > 0;
  } catch (cause) {
    db.exec('ROLLBACK');
    throw cause;
  }
}
function defer(db: DatabaseSync, job: DeliveryJob, dueAt: number) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const database = syncDatabase(db);
    const changed = database
      .update(alertDeliveryJobs)
      .set({
        state: 'pending',
        dueAt,
        attempts: sql`${alertDeliveryJobs.attempts} - 1`,
        firstAttemptAt: sql`case when ${alertDeliveryJobs.attempts} = 1 then null else ${alertDeliveryJobs.firstAttemptAt} end`,
        leaseToken: null,
        leaseUntil: null,
      })
      .where(
        and(
          eq(alertDeliveryJobs.id, job.id),
          eq(alertDeliveryJobs.state, 'sending'),
          eq(alertDeliveryJobs.leaseToken, job.token),
        ),
      )
      .run();
    if (changed.changes) {
      const latest = database
        .select({ id: max(alertDeliveryAttempts.id) })
        .from(alertDeliveryAttempts)
        .where(
          and(eq(alertDeliveryAttempts.jobId, job.id), eq(alertDeliveryAttempts.result, 'sending')),
        );
      database.delete(alertDeliveryAttempts).where(eq(alertDeliveryAttempts.id, latest)).run();
    }
    db.exec('COMMIT');
    return changed.changes > 0;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
export function createAlertDeliveryStore(db: DatabaseSync) {
  return {
    enqueue: enqueue.bind(null, db),
    startTest: startTest.bind(null, db),
    claim: claim.bind(null, db),
    finish: finish.bind(null, db),
    defer: defer.bind(null, db),
    nextWake: nextDeliveryWake.bind(null, db),
  };
}
