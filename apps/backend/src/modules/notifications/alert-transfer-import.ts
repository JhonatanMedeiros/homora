import { createHash } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import {
  monitors as monitorTable,
  serviceGroups,
  notificationChannels,
  syncDatabase,
} from '@homora/db';
import {
  alertRoutingInputSchema,
  alertTransferMappingSchema,
  portableAlertsSchema,
  type AlertTransferMapping,
  type PortableAlerts,
} from '@homora/contracts';
import { createAlertRoutingStore } from './alert-routing-store.js';

type Writer = { actor: string; ipAddress: string; at: number };
type RuleInput = ReturnType<typeof alertRoutingInputSchema.parse>;
type ImportRule = {
  index: number;
  status: 'ready' | 'missing-reference' | 'priority-conflict';
  rule?: RuleInput;
};

function snapshot(db: DatabaseSync) {
  return {
    monitors: syncDatabase(db)
      .select({ id: monitorTable.id, name: monitorTable.name })
      .from(monitorTable)
      .orderBy(monitorTable.id)
      .all(),
    groups: syncDatabase(db)
      .select({ id: serviceGroups.id, name: serviceGroups.name })
      .from(serviceGroups)
      .orderBy(serviceGroups.id)
      .all(),
    channels: syncDatabase(db)
      .select({ id: notificationChannels.id, name: notificationChannels.name })
      .from(notificationChannels)
      .orderBy(notificationChannels.id)
      .all(),
    rules: createAlertRoutingStore(db).list(),
  };
}

function translatedRule(
  rule: PortableAlerts['rules'][number],
  mapping: AlertTransferMapping,
): RuleInput {
  function resolve(names: string[], kind: keyof AlertTransferMapping): number[] {
    const ids = names.map((name) => mapping[kind].find((entry) => entry.name === name)?.id);
    if (ids.some((id) => id === undefined) || new Set(ids).size !== ids.length)
      throw new Error('Missing reference');
    return ids as number[];
  }
  const { monitors, groups, ...conditions } = rule.selector;
  const action =
    rule.action.kind === 'discard'
      ? rule.action
      : { kind: 'deliver', channelIds: resolve(rule.action.channels, 'channels') };
  const followUps = rule.followUps?.map(({ channels, ...step }) => ({
    ...step,
    channelIds: resolve(channels, 'channels'),
  }));
  return alertRoutingInputSchema.parse({
    ...rule,
    selector: {
      ...conditions,
      ...(monitors ? { monitorIds: resolve(monitors, 'monitors') } : {}),
      ...(groups ? { groupIds: resolve(groups, 'groups') } : {}),
    },
    action,
    ...(followUps ? { followUps } : {}),
  });
}

/** A preview is bound to the document, explicit mapping and relevant local configuration. */
export function previewPortableAlerts(
  db: DatabaseSync,
  documentInput: unknown,
  mappingInput: unknown,
) {
  const document = portableAlertsSchema.parse(documentInput);
  const mapping = alertTransferMappingSchema.parse(mappingInput);
  const state = snapshot(db);
  const token = createHash('sha256')
    .update(JSON.stringify({ document, mapping, state }))
    .digest('hex');
  const available = {
    monitors: new Set(state.monitors.map((row) => Number(row.id))),
    groups: new Set(state.groups.map((row) => Number(row.id))),
    channels: new Set(state.channels.map((row) => Number(row.id))),
  };
  const validMapping = Object.fromEntries(
    (['monitors', 'groups', 'channels'] as const).map((kind) => [
      kind,
      mapping[kind].filter(({ id }) => available[kind].has(id)),
    ]),
  ) as AlertTransferMapping;
  const priorities = new Set(state.rules.map(({ priority }) => priority));
  const rules: ImportRule[] = document.rules.map((rule, index) => {
    if (priorities.has(rule.priority)) return { index, status: 'priority-conflict' };
    try {
      const translated = translatedRule(rule, validMapping);
      priorities.add(rule.priority);
      return { index, status: 'ready', rule: translated };
    } catch {
      return { index, status: 'missing-reference' };
    }
  });
  return {
    token,
    rules,
    choices: {
      monitors: state.monitors.map((row) => ({ id: Number(row.id), name: String(row.name) })),
      groups: state.groups.map((row) => ({ id: Number(row.id), name: String(row.name) })),
      channels: state.channels.map((row) => ({ id: Number(row.id), name: String(row.name) })),
    },
  };
}

export function applyPortableAlerts(
  db: DatabaseSync,
  document: unknown,
  mapping: unknown,
  expectedToken: string,
  writer: Writer,
) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const preview = previewPortableAlerts(db, document, mapping);
    if (preview.token !== expectedToken) {
      db.exec('ROLLBACK');
      return { status: 'stale' as const };
    }
    let created = 0;
    for (const item of preview.rules) {
      if (item.status !== 'ready' || !item.rule) continue;
      createAlertRoutingStore(db).save(item.rule, undefined, undefined, writer);
      created++;
    }
    db.exec('COMMIT');
    return { status: 'applied' as const, created };
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
