import type { DatabaseSync } from 'node:sqlite';
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { alertRoutingRules, auditEvents, notificationChannels, syncDatabase } from '@homora/db';
import {
  alertRoutingInputSchema,
  alertRoutingRuleSchema,
  alertRoutingSimulationSchema,
  type AlertRoutingRule,
} from '@homora/contracts';
import {
  AlertReferenceError,
  validateAlertSelectorReferences,
} from '../alert-selector-references.js';
import { routeAlert } from './alert-routing.js';
import { enabledChannels } from '../channels/index.js';

const rowSchema = z.object({
  id: z.number().int().positive(),
  priority: z.number().int().nonnegative(),
  enabled: z.boolean(),
  selector: z.string(),
  schedule: z.string().nullable(),
  grouping: z.string().nullable(),
  followUps: z.string().nullable(),
  action: z.string(),
});
type RuleInput = z.infer<typeof alertRoutingInputSchema>;
export class AlertRuleConflict extends Error {}
type Writer = { actor: string; ipAddress: string; at: number };

function auditRule(db: DatabaseSync, writer: Writer | undefined, action: string, id: number) {
  if (!writer) return;
  syncDatabase(db)
    .insert(auditEvents)
    .values({
      actor: writer.actor,
      action,
      result: 'ok',
      createdAt: writer.at,
      detail: String(id),
      ipAddress: writer.ipAddress.slice(0, 64),
    })
    .run();
}

export function listAlertRules(db: DatabaseSync): AlertRoutingRule[] {
  return syncDatabase(db)
    .select()
    .from(alertRoutingRules)
    .orderBy(alertRoutingRules.priority)
    .all()
    .map((raw) => {
      const row = rowSchema.parse(raw);
      return alertRoutingRuleSchema.parse({
        id: row.id,
        priority: row.priority,
        enabled: row.enabled,
        selector: JSON.parse(row.selector) as unknown,
        ...(row.schedule === null ? {} : { schedule: JSON.parse(row.schedule) as unknown }),
        ...(row.grouping === null ? {} : { grouping: JSON.parse(row.grouping) as unknown }),
        ...(row.followUps === null ? {} : { followUps: JSON.parse(row.followUps) as unknown }),
        action: JSON.parse(row.action) as unknown,
      });
    });
}

function persist(db: DatabaseSync, data: RuleInput, id?: number) {
  const fields = {
    priority: data.priority,
    enabled: data.enabled,
    selector: JSON.stringify(data.selector),
    schedule: data.schedule ? JSON.stringify(data.schedule) : null,
    grouping: data.grouping ? JSON.stringify(data.grouping) : null,
    followUps: data.followUps ? JSON.stringify(data.followUps) : null,
    action: JSON.stringify(data.action),
  };
  if (id !== undefined) {
    syncDatabase(db)
      .update(alertRoutingRules)
      .set(fields)
      .where(eq(alertRoutingRules.id, id))
      .run();
    return id;
  }
  return Number(syncDatabase(db).insert(alertRoutingRules).values(fields).run().lastInsertRowid);
}

export function validateRuleReferences(db: DatabaseSync, data: RuleInput) {
  validateAlertSelectorReferences(db, data.selector);
  const find = (id: number) =>
    syncDatabase(db)
      .select({ id: notificationChannels.id })
      .from(notificationChannels)
      .where(eq(notificationChannels.id, id))
      .get();
  const lists = [
    ...(data.action.kind === 'deliver' ? [data.action.channelIds] : []),
    ...(data.followUps ?? []).map((step) => step.channelIds),
  ];
  for (const ids of lists) {
    if (new Set(ids).size !== ids.length) throw new AlertReferenceError('Duplicate reference');
    if (ids.some((item) => !find(item))) throw new AlertReferenceError('Missing reference');
  }
}

function save(
  db: DatabaseSync,
  value: unknown,
  id?: number,
  expected?: AlertRoutingRule,
  writer?: Writer,
): AlertRoutingRule | null {
  const data = alertRoutingInputSchema.parse(value);
  const nested = db.isTransaction;
  db.exec(nested ? 'SAVEPOINT alert_rule_save' : 'BEGIN IMMEDIATE');
  try {
    if (
      id !== undefined &&
      !syncDatabase(db)
        .select({ id: alertRoutingRules.id })
        .from(alertRoutingRules)
        .where(eq(alertRoutingRules.id, id))
        .get()
    ) {
      db.exec(nested ? 'ROLLBACK TO alert_rule_save; RELEASE alert_rule_save' : 'ROLLBACK');
      return null;
    }
    if (
      id !== undefined &&
      expected &&
      !isDeepStrictEqual(
        listAlertRules(db).find((rule) => rule.id === id),
        expected,
      )
    )
      throw new AlertRuleConflict();
    validateRuleReferences(db, data);
    const result = alertRoutingRuleSchema.parse({ ...data, id: persist(db, data, id) });
    auditRule(db, writer, id === undefined ? 'alert-rule-create' : 'alert-rule-update', result.id);
    db.exec(nested ? 'RELEASE alert_rule_save' : 'COMMIT');
    return result;
  } catch (error) {
    db.exec(nested ? 'ROLLBACK TO alert_rule_save; RELEASE alert_rule_save' : 'ROLLBACK');
    throw error;
  }
}

function remove(db: DatabaseSync, id: number, expected: AlertRoutingRule, writer?: Writer) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const current = listAlertRules(db).find((rule) => rule.id === id);
    if (!current) {
      db.exec('COMMIT');
      return false;
    }
    if (!isDeepStrictEqual(current, expected)) throw new AlertRuleConflict();
    syncDatabase(db).delete(alertRoutingRules).where(eq(alertRoutingRules.id, id)).run();
    auditRule(db, writer, 'alert-rule-delete', id);
    db.exec('COMMIT');
    return true;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function simulate(db: DatabaseSync, value: unknown) {
  const event = alertRoutingSimulationSchema.parse(value);
  db.exec('BEGIN');
  try {
    validateAlertSelectorReferences(db, {
      ...(event.monitorId === null ? {} : { monitorIds: [event.monitorId] }),
      ...(event.groupId === null ? {} : { groupIds: [event.groupId] }),
    });
    const result = routeAlert(
      event,
      listAlertRules(db),
      enabledChannels(db).map((channel) => channel.id),
    );
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

/** Stores policies without ever serializing channel credentials into them. */
export function createAlertRoutingStore(db: DatabaseSync) {
  return {
    list: () => listAlertRules(db),
    simulate: (value: unknown) => simulate(db, value),
    save: (value: unknown, id?: number, expected?: AlertRoutingRule, writer?: Writer) =>
      save(db, value, id, expected, writer),
    remove: (id: number, expected: AlertRoutingRule, writer?: Writer) =>
      remove(db, id, expected, writer),
  };
}
