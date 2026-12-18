import type { DatabaseSync } from 'node:sqlite';
import { isDeepStrictEqual } from 'node:util';
import { desc, gte } from 'drizzle-orm';
import {
  alertRoutingRuleSchema,
  type AlertRuleComparison,
  type AlertRoutingRule,
} from '@homora/contracts';
import { alertDecisions, notificationChannels, syncDatabase } from '@homora/db';
import { routeAlert, type AlertRoutingEvent } from './alert-routing.js';
import { AlertReferenceError } from '../alert-selector-references.js';
import { listAlertRules, validateRuleReferences } from './alert-routing-store.js';

/** At most this many recent decisions are replayed, from at most this many days back. */
export const COMPARISON_SAMPLE = 200;
export const COMPARISON_DAYS = 30;
/** Below this many events a comparison says little; the answer says so. */
export const COMPARISON_MINIMUM = 20;
const MAX_EXAMPLES = 20;

type Routed = ReturnType<typeof routeAlert>;
const groupingOf = (rules: readonly AlertRoutingRule[], routed: Routed) =>
  rules.find((rule) => rule.id === routed.ruleId)?.grouping ?? null;

/**
 * What a draft of the alert rules would have done with the recent local events, next to what the
 * saved rules do. It replays stored routing decisions through the same router and writes nothing:
 * no message is queued or sent, and neither the rules nor the history change.
 */
export function compareAlertRules(
  db: DatabaseSync,
  draft: readonly AlertRoutingRule[],
  options: { now?: number } = {},
): AlertRuleComparison {
  const now = options.now ?? Date.now();
  const orm = syncDatabase(db);
  const rules = draft.map((rule) => alertRoutingRuleSchema.parse(rule));
  if (new Set(rules.map((rule) => rule.id)).size !== rules.length)
    throw new AlertReferenceError('Duplicate rule');
  for (const { id: _id, ...rule } of rules) validateRuleReferences(db, rule);
  const saved = listAlertRules(db);
  const channels = orm
    .select({
      id: notificationChannels.id,
      name: notificationChannels.name,
      enabled: notificationChannels.enabled,
    })
    .from(notificationChannels)
    .all();
  const enabled = channels.filter((channel) => channel.enabled).map((channel) => channel.id);
  const labels = new Map(channels.map((channel) => [channel.id, channel.name]));
  const sample = orm
    .select({
      eventType: alertDecisions.eventType,
      severity: alertDecisions.severity,
      monitorId: alertDecisions.monitorId,
      groupId: alertDecisions.groupId,
      silenceId: alertDecisions.silenceId,
      createdAt: alertDecisions.createdAt,
    })
    .from(alertDecisions)
    .where(gte(alertDecisions.createdAt, now - COMPARISON_DAYS * 86_400_000))
    .orderBy(desc(alertDecisions.createdAt), desc(alertDecisions.id))
    .limit(COMPARISON_SAMPLE)
    .all();
  const result: AlertRuleComparison = {
    sample: {
      size: sample.length,
      from: sample.length > 0 ? Math.min(...sample.map((row) => row.createdAt)) : null,
      to: sample.length > 0 ? Math.max(...sample.map((row) => row.createdAt)) : null,
      sufficient: sample.length >= COMPARISON_MINIMUM,
      minimum: COMPARISON_MINIMUM,
    },
    changed: 0,
    movedChannel: 0,
    newlySuppressed: 0,
    noLongerSuppressed: 0,
    groupingChanged: 0,
    silenced: 0,
    channels: [],
    examples: [],
  };
  const moved = new Map<number, { gained: number; lost: number }>();
  const tally = (id: number, key: 'gained' | 'lost') => {
    const row = moved.get(id) ?? { gained: 0, lost: 0 };
    row[key]++;
    moved.set(id, row);
  };
  for (const row of sample) {
    if (row.silenceId !== null) {
      // A silence stops delivery whatever the rules say, so a rule change cannot alter it.
      result.silenced++;
      continue;
    }
    const event: AlertRoutingEvent = {
      monitorId: row.monitorId,
      groupId: row.groupId,
      eventType: row.eventType,
      severity: row.severity === 'info' || row.severity === 'warning' ? row.severity : 'critical',
    };
    const before = routeAlert(event, saved, enabled);
    const after = routeAlert(event, rules, enabled);
    const grouping = !isDeepStrictEqual(groupingOf(saved, before), groupingOf(rules, after));
    const gained = after.channelIds.filter((id) => !before.channelIds.includes(id));
    const lost = before.channelIds.filter((id) => !after.channelIds.includes(id));
    const suppressed = !before.discarded && after.discarded;
    const restored = before.discarded && !after.discarded;
    const channelMove =
      !before.discarded && !after.discarded && (gained.length > 0 || lost.length > 0);
    if (suppressed) result.newlySuppressed++;
    if (restored) result.noLongerSuppressed++;
    if (channelMove) result.movedChannel++;
    if (grouping && !before.discarded && !after.discarded) result.groupingChanged++;
    for (const id of gained) tally(id, 'gained');
    for (const id of lost) tally(id, 'lost');
    if (suppressed || restored || channelMove) {
      result.changed++;
      if (result.examples.length < MAX_EXAMPLES)
        result.examples.push({
          eventType: row.eventType,
          severity: event.severity,
          monitorId: row.monitorId,
          before: {
            ruleId: before.ruleId,
            channelIds: before.channelIds,
            discarded: before.discarded,
          },
          after: { ruleId: after.ruleId, channelIds: after.channelIds, discarded: after.discarded },
        });
    }
  }
  result.channels = [...moved.entries()]
    .sort(([a], [b]) => a - b)
    .map(([id, counts]) => Object.assign({ id, label: labels.get(id) ?? String(id) }, counts));
  return result;
}
