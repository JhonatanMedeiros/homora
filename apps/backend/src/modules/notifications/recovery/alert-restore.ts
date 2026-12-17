import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { and, count, eq, inArray, isNotNull, lte, max, sql } from 'drizzle-orm';
import {
  alertDecisions,
  alertDeliveryAttempts,
  alertDeliveryJobs,
  alertFollowUps,
  alertGroups,
  appSettings,
  auditEvents,
  capacityDeliveries,
  syncDatabase,
} from '@homora/db';

const KEY = 'alert_restore_pause';
const pauseSchema = z
  .object({
    pausedAt: z.number().int().nonnegative(),
    maxJobId: z.number().int().nonnegative(),
    maxFollowUpId: z.number().int().nonnegative(),
    maxDecisionId: z.number().int().nonnegative(),
    snapshotAt: z.number().int().nonnegative().nullable().optional(),
    /** Capacity deliveries pending in the snapshot, as [transition id, channel id]. */
    capacityDeliveries: z.array(z.tuple([z.string(), z.number().int()])).optional(),
  })
  .strict();
type Writer = { actor: string; ipAddress: string };

function readSnapshotTime(db: DatabaseSync): number | null {
  const row = z
    .object({ value: z.string() })
    .optional()
    .parse(
      syncDatabase(db)
        .select({ value: appSettings.value })
        .from(appSettings)
        .where(eq(appSettings.key, 'alert_backup_created_at'))
        .get(),
    );
  if (!row || !/^\d+$/u.test(row.value)) return null;
  const value = Number(row.value);
  return Number.isSafeInteger(value) && value >= 0 && value <= 8_640_000_000_000_000 ? value : null;
}

export function readAlertRestorePause(db: DatabaseSync) {
  const row = z
    .object({ value: z.string() })
    .optional()
    .parse(
      syncDatabase(db)
        .select({ value: appSettings.value })
        .from(appSettings)
        .where(eq(appSettings.key, KEY))
        .get(),
    );
  return row ? pauseSchema.parse(JSON.parse(row.value) as unknown) : null;
}

type Pause = NonNullable<ReturnType<typeof readAlertRestorePause>>;

/** The restored capacity deliveries that have not been sent or cancelled yet. */
function pendingRestoredCapacity(db: DatabaseSync, pause: Pause) {
  const restored = new Set(pause.capacityDeliveries?.map(([id, channel]) => `${id}:${channel}`));
  if (restored.size === 0) return [];
  return syncDatabase(db)
    .select({
      transitionId: capacityDeliveries.transitionId,
      channelId: capacityDeliveries.channelId,
    })
    .from(capacityDeliveries)
    .where(eq(capacityDeliveries.status, 'pending'))
    .all()
    .filter((row) => restored.has(`${row.transitionId}:${row.channelId}`));
}

export function describeAlertRestorePause(db: DatabaseSync) {
  const pause = readAlertRestorePause(db);
  if (!pause) return null;
  const database = syncDatabase(db);
  return {
    pausedAt: pause.pausedAt,
    snapshotAt: pause.snapshotAt ?? null,
    pendingDeliveries: database
      .select({ n: count() })
      .from(alertDeliveryJobs)
      .where(
        and(
          lte(alertDeliveryJobs.id, pause.maxJobId),
          inArray(alertDeliveryJobs.state, ['pending', 'sending', 'testing']),
        ),
      )
      .get()!.n,
    pendingFollowUps: database
      .select({ n: count() })
      .from(alertFollowUps)
      .where(
        and(
          lte(alertFollowUps.id, pause.maxFollowUpId),
          inArray(alertFollowUps.state, ['pending', 'queued']),
        ),
      )
      .get()!.n,
    pendingCapacity: pendingRestoredCapacity(db, pause).length,
  };
}

/** Call before any alert worker is created; an existing pause is never overwritten on restart. */
export function pauseRestoredAlerts(db: DatabaseSync, now: number) {
  db.exec('BEGIN IMMEDIATE');
  try {
    if (!readAlertRestorePause(db)) {
      const database = syncDatabase(db);
      const pause = {
        pausedAt: now,
        snapshotAt: readSnapshotTime(db),
        maxJobId:
          database
            .select({ id: max(alertDeliveryJobs.id) })
            .from(alertDeliveryJobs)
            .get()?.id ?? 0,
        maxFollowUpId:
          database
            .select({ id: max(alertFollowUps.id) })
            .from(alertFollowUps)
            .get()?.id ?? 0,
        maxDecisionId:
          database
            .select({ id: max(alertDecisions.id) })
            .from(alertDecisions)
            .get()?.id ?? 0,
        capacityDeliveries: database
          .select({
            transitionId: capacityDeliveries.transitionId,
            channelId: capacityDeliveries.channelId,
          })
          .from(capacityDeliveries)
          .where(eq(capacityDeliveries.status, 'pending'))
          .all()
          .map((row) => [row.transitionId, row.channelId] as [string, number]),
      };
      database
        .insert(appSettings)
        .values({ key: KEY, value: JSON.stringify(pause) })
        .run();
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

/** The person's choice affects only work present in the restored snapshot, not new work. */
export function resolveAlertRestorePause(
  db: DatabaseSync,
  choice: 'resume' | 'discard',
  writer: Writer,
  now: number,
) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const pause = readAlertRestorePause(db);
    if (!pause) {
      db.exec('ROLLBACK');
      return false;
    }
    const database = syncDatabase(db);
    database
      .update(alertDeliveryAttempts)
      .set({ result: 'uncertain', error: 'Delivery outcome unknown' })
      .where(
        and(
          eq(alertDeliveryAttempts.result, 'sending'),
          lte(alertDeliveryAttempts.jobId, pause.maxJobId),
        ),
      )
      .run();
    if (choice === 'discard') {
      database
        .update(alertDeliveryJobs)
        .set({
          state: 'cancelled',
          finishedAt: now,
          lastError: 'Discarded after restore',
          leaseToken: null,
          leaseUntil: null,
        })
        .where(
          and(
            lte(alertDeliveryJobs.id, pause.maxJobId),
            inArray(alertDeliveryJobs.state, ['pending', 'sending', 'testing']),
          ),
        )
        .run();
      const groups = database
        .select({ id: alertDeliveryJobs.groupId })
        .from(alertDeliveryJobs)
        .where(
          and(
            lte(alertDeliveryJobs.id, pause.maxJobId),
            eq(alertDeliveryJobs.state, 'cancelled'),
            isNotNull(alertDeliveryJobs.groupId),
          ),
        );
      database
        .update(alertGroups)
        .set({ state: 'closed' })
        .where(inArray(alertGroups.id, groups))
        .run();
      for (const row of pendingRestoredCapacity(db, pause))
        database
          .update(capacityDeliveries)
          .set({ status: 'cancelled' })
          .where(
            and(
              eq(capacityDeliveries.transitionId, row.transitionId),
              eq(capacityDeliveries.channelId, row.channelId),
              eq(capacityDeliveries.status, 'pending'),
            ),
          )
          .run();
      database
        .update(alertFollowUps)
        .set({ state: 'cancelled', reason: 'Discarded after restore' })
        .where(
          and(
            lte(alertFollowUps.id, pause.maxFollowUpId),
            inArray(alertFollowUps.state, ['pending', 'queued']),
          ),
        )
        .run();
      database
        .update(alertDecisions)
        .set({ resumedAt: sql`coalesce(${alertDecisions.resumedAt}, ${now})` })
        .where(
          and(
            lte(alertDecisions.id, pause.maxDecisionId),
            eq(alertDecisions.outcome, 'suppressed'),
          ),
        )
        .run();
      database
        .update(alertDeliveryJobs)
        .set({ resumedAt: sql`coalesce(${alertDeliveryJobs.resumedAt}, ${now})` })
        .where(
          and(lte(alertDeliveryJobs.id, pause.maxJobId), isNotNull(alertDeliveryJobs.silencedBy)),
        )
        .run();
    } else {
      database
        .update(alertDeliveryJobs)
        .set({
          state: 'pending',
          leaseToken: null,
          leaseUntil: null,
          lastError: 'Delivery outcome unknown',
        })
        .where(
          and(lte(alertDeliveryJobs.id, pause.maxJobId), eq(alertDeliveryJobs.state, 'sending')),
        )
        .run();
      database
        .update(alertDeliveryJobs)
        .set({
          state: 'uncertain',
          finishedAt: now,
          leaseToken: null,
          leaseUntil: null,
          lastError: 'Delivery outcome unknown',
        })
        .where(
          and(lte(alertDeliveryJobs.id, pause.maxJobId), eq(alertDeliveryJobs.state, 'testing')),
        )
        .run();
    }
    database
      .delete(appSettings)
      .where(inArray(appSettings.key, [KEY, 'alert_backup_created_at']))
      .run();
    database
      .insert(auditEvents)
      .values({
        actor: writer.actor,
        action: 'alert-restore-resolve',
        result: 'ok',
        createdAt: now,
        detail: choice,
        ipAddress: writer.ipAddress.slice(0, 64),
      })
      .run();
    db.exec('COMMIT');
    return true;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
