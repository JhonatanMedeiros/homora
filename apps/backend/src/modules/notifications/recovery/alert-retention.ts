import type { DatabaseSync } from 'node:sqlite';
import {
  and,
  asc,
  desc,
  eq,
  exists,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  notExists,
  notInArray,
  or,
  sql,
} from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import {
  alertDecisions,
  alertDeliveryJobs,
  alertFollowUps,
  alertGroupMembers,
  alertGroups,
  appSettings,
  syncDatabase,
} from '@homora/db';

export const ALERT_HISTORY_MAX_AGE_MS = 90 * 24 * 60 * 60_000;
export const ALERT_HISTORY_MAX_ENTRIES = 10_000;
export type AlertRetentionPolicy = { maxAgeMs: number; maxEntries: number };
export const DEFAULT_ALERT_RETENTION: AlertRetentionPolicy = {
  maxAgeMs: ALERT_HISTORY_MAX_AGE_MS,
  maxEntries: ALERT_HISTORY_MAX_ENTRIES,
};
const BATCH = 250;
const KEY = 'alert_history_removed_deliveries';
const COUNTERS = {
  deliveries: KEY,
  decisions: 'alert_history_removed_decisions',
  groups: 'alert_history_removed_groups',
  followUps: 'alert_history_removed_followups',
} as const;

function increment(db: DatabaseSync, key: string, amount: number) {
  if (amount)
    syncDatabase(db)
      .insert(appSettings)
      .values({ key, value: String(amount) })
      .onConflictDoUpdate({
        target: appSettings.key,
        set: {
          value: sql`cast(cast(${appSettings.value} as integer) + cast(${amount} as integer) as text)`,
        },
      })
      .run();
}

function pruneDependentHistory(db: DatabaseSync, cutoff: number, maxEntries: number) {
  const database = syncDatabase(db);
  const oldFollowUps = database
    .select({ id: alertFollowUps.id })
    .from(alertFollowUps)
    .orderBy(desc(alertFollowUps.id))
    .limit(Number.MAX_SAFE_INTEGER)
    .offset(maxEntries);
  const followUpJobs = database
    .select({ id: alertDeliveryJobs.id })
    .from(alertDeliveryJobs)
    .where(eq(alertDeliveryJobs.followUpId, alertFollowUps.id));
  const removableFollowUps = database
    .select({ id: alertFollowUps.id })
    .from(alertFollowUps)
    .where(
      and(
        notInArray(alertFollowUps.state, ['pending', 'queued']),
        or(lt(alertFollowUps.deadlineAt, cutoff), inArray(alertFollowUps.id, oldFollowUps)),
        notExists(followUpJobs),
      ),
    )
    .orderBy(alertFollowUps.id)
    .limit(BATCH);
  const followUps = database
    .delete(alertFollowUps)
    .where(inArray(alertFollowUps.id, removableFollowUps))
    .run().changes;
  const oldGroups = database
    .select({ id: alertGroups.id })
    .from(alertGroups)
    .orderBy(desc(alertGroups.id))
    .limit(Number.MAX_SAFE_INTEGER)
    .offset(maxEntries);
  const groupJobs = database
    .select({ id: alertDeliveryJobs.id })
    .from(alertDeliveryJobs)
    .where(eq(alertDeliveryJobs.groupId, alertGroups.id));
  const removableGroups = database
    .select({ id: alertGroups.id })
    .from(alertGroups)
    .where(
      and(
        eq(alertGroups.state, 'closed'),
        or(lt(alertGroups.lastAt, cutoff), inArray(alertGroups.id, oldGroups)),
        notExists(groupJobs),
      ),
    )
    .orderBy(alertGroups.id)
    .limit(BATCH);
  const groups = database
    .delete(alertGroups)
    .where(inArray(alertGroups.id, removableGroups))
    .run().changes;
  // Keep an opening and its recoveries together until every related record can be pruned.
  const recovery = alias(alertDecisions, 'recovery');
  const member = alias(alertDecisions, 'member');
  const oldDecisions = database
    .select({ id: alertDecisions.id })
    .from(alertDecisions)
    .orderBy(desc(alertDecisions.id))
    .limit(Number.MAX_SAFE_INTEGER)
    .offset(maxEntries);
  const recoveries = database
    .select({ id: recovery.id })
    .from(recovery)
    .where(eq(recovery.openingDecisionId, alertDecisions.id));
  const memberJobs = database
    .select({ id: alertDeliveryJobs.id })
    .from(alertDeliveryJobs)
    .where(eq(alertDeliveryJobs.decisionId, member.id));
  const memberGroups = database
    .select({ id: alertGroupMembers.decisionId })
    .from(alertGroupMembers)
    .where(eq(alertGroupMembers.decisionId, member.id));
  const memberFollowUps = database
    .select({ id: alertFollowUps.id })
    .from(alertFollowUps)
    .where(eq(alertFollowUps.decisionId, member.id));
  const keepMember = database
    .select({ id: member.id })
    .from(member)
    .where(
      and(
        or(eq(member.id, alertDecisions.id), eq(member.openingDecisionId, alertDecisions.id)),
        or(
          and(gte(member.createdAt, cutoff), notInArray(member.id, oldDecisions)),
          and(eq(member.outcome, 'suppressed'), isNull(member.resumedAt)),
          exists(memberJobs),
          exists(memberGroups),
          exists(memberFollowUps),
        ),
      ),
    );
  const pairs = database
    .select({ id: alertDecisions.id })
    .from(alertDecisions)
    .where(
      and(
        inArray(alertDecisions.eventType, ['down', 'reported', 'agent-down', 'measurement-down']),
        or(lt(alertDecisions.createdAt, cutoff), inArray(alertDecisions.id, oldDecisions)),
        exists(recoveries),
        notExists(keepMember),
      ),
    )
    .orderBy(alertDecisions.id)
    .limit(BATCH)
    .all();
  let decisions = 0;
  for (const { id } of pairs) {
    decisions += Number(
      database.delete(alertDecisions).where(eq(alertDecisions.openingDecisionId, id)).run().changes,
    );
    decisions += Number(
      database.delete(alertDecisions).where(eq(alertDecisions.id, id)).run().changes,
    );
  }
  increment(db, COUNTERS.followUps, Number(followUps));
  increment(db, COUNTERS.groups, Number(groups));
  increment(db, COUNTERS.decisions, decisions);
}

/** Removes terminal delivery records in bounded batches, preserving unresolved opening evidence. */
export function pruneAlertDeliveryHistory(
  db: DatabaseSync,
  now: number,
  policy: AlertRetentionPolicy = DEFAULT_ALERT_RETENTION,
) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const database = syncDatabase(db);
    const opening = alias(alertDecisions, 'opening');
    const recovery = alias(alertDecisions, 'recovery');
    const pending = alias(alertDeliveryJobs, 'pending');
    const groupMember = alias(alertGroupMembers, 'gm');
    const recoveryMember = alias(alertGroupMembers, 'rm');
    const oldJobs = database
      .select({ id: alertDeliveryJobs.id })
      .from(alertDeliveryJobs)
      .orderBy(desc(alertDeliveryJobs.id))
      .limit(Number.MAX_SAFE_INTEGER)
      .offset(policy.maxEntries);
    const groupedOpening = database
      .select({ id: groupMember.decisionId })
      .from(groupMember)
      .where(
        and(
          eq(groupMember.groupId, alertDeliveryJobs.groupId),
          eq(groupMember.decisionId, opening.id),
        ),
      );
    const recoveries = database
      .select({ id: recovery.id })
      .from(recovery)
      .where(eq(recovery.openingDecisionId, opening.id));
    const groupedRecovery = database
      .select({ id: recoveryMember.decisionId })
      .from(recoveryMember)
      .where(
        and(
          eq(recoveryMember.groupId, pending.groupId),
          eq(recoveryMember.decisionId, recovery.id),
        ),
      );
    const pendingRecoveries = database
      .select({ id: recovery.id })
      .from(recovery)
      .innerJoin(pending, or(eq(pending.decisionId, recovery.id), exists(groupedRecovery)))
      .where(
        and(
          eq(recovery.openingDecisionId, opening.id),
          inArray(pending.state, ['pending', 'sending', 'testing']),
        ),
      );
    const neededOpening = database
      .select({ id: opening.id })
      .from(opening)
      .where(
        and(
          or(eq(opening.id, alertDeliveryJobs.decisionId), exists(groupedOpening)),
          inArray(opening.eventType, ['down', 'reported', 'agent-down', 'measurement-down']),
          or(notExists(recoveries), exists(pendingRecoveries)),
        ),
      );
    const rows = database
      .select({ id: alertDeliveryJobs.id })
      .from(alertDeliveryJobs)
      .where(
        and(
          inArray(alertDeliveryJobs.state, ['accepted', 'failed', 'cancelled', 'uncertain']),
          isNotNull(alertDeliveryJobs.finishedAt),
          or(
            lt(alertDeliveryJobs.createdAt, now - policy.maxAgeMs),
            inArray(alertDeliveryJobs.id, oldJobs),
          ),
          notExists(neededOpening),
        ),
      )
      .orderBy(asc(alertDeliveryJobs.id))
      .limit(BATCH)
      .all();
    for (const { id } of rows)
      database.delete(alertDeliveryJobs).where(eq(alertDeliveryJobs.id, id)).run();
    increment(db, KEY, rows.length);
    pruneDependentHistory(db, now - policy.maxAgeMs, policy.maxEntries);
    db.exec('COMMIT');
    return rows.length;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function removed(db: DatabaseSync, key: string): number {
  const row = syncDatabase(db)
    .select({ value: appSettings.value })
    .from(appSettings)
    .where(eq(appSettings.key, key))
    .get();
  return row && /^\d+$/u.test(row.value) ? Number(row.value) : 0;
}
export function removedAlertDeliveries(db: DatabaseSync): number {
  return removed(db, KEY);
}
export function removedAlertHistory(db: DatabaseSync) {
  return {
    deliveries: removed(db, COUNTERS.deliveries),
    decisions: removed(db, COUNTERS.decisions),
    groups: removed(db, COUNTERS.groups),
    followUps: removed(db, COUNTERS.followUps),
  };
}
