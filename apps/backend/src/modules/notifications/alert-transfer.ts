import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import {
  monitors as monitorTable,
  serviceGroups,
  notificationChannels,
  syncDatabase,
} from '@homora/db';
import { portableAlertsSchema, type PortableAlerts } from '@homora/contracts';
import { createAlertRoutingStore } from './alert-routing-store.js';

const namedRow = z.object({ id: z.number().int().positive(), name: z.string().min(1).max(200) });
type NamedRow = z.infer<typeof namedRow>;

function references(rows: NamedRow[], ids: number[]): string[] {
  return ids.map((id) => {
    const row = rows.find((candidate) => candidate.id === id);
    if (!row || rows.filter((candidate) => candidate.name === row.name).length !== 1)
      throw new Error('Ambiguous or missing alert reference');
    return row.name;
  });
}

/** Portable configuration is opt-in and contains names, never local IDs or channel settings. */
export function exportPortableAlerts(db: DatabaseSync): PortableAlerts {
  const monitors = syncDatabase(db)
    .select({ id: monitorTable.id, name: monitorTable.name })
    .from(monitorTable)
    .orderBy(monitorTable.id)
    .all()
    .map((row) => namedRow.parse(row));
  const groups = syncDatabase(db)
    .select({ id: serviceGroups.id, name: serviceGroups.name })
    .from(serviceGroups)
    .orderBy(serviceGroups.id)
    .all()
    .map((row) => namedRow.parse(row));
  const channels = syncDatabase(db)
    .select({ id: notificationChannels.id, name: notificationChannels.name })
    .from(notificationChannels)
    .orderBy(notificationChannels.id)
    .all()
    .map((row) => namedRow.parse(row));
  const rules = createAlertRoutingStore(db)
    .list()
    .map(({ id: _id, selector, action, followUps, ...rule }) => {
      const { monitorIds, groupIds, ...conditions } = selector;
      return Object.assign(
        {},
        rule,
        {
          selector: {
            ...conditions,
            ...(monitorIds ? { monitors: references(monitors, monitorIds) } : {}),
            ...(groupIds ? { groups: references(groups, groupIds) } : {}),
          },
          action:
            action.kind === 'discard'
              ? action
              : { kind: 'deliver' as const, channels: references(channels, action.channelIds) },
        },
        followUps
          ? {
              followUps: followUps.map(({ channelIds, ...step }) =>
                Object.assign({}, step, { channels: references(channels, channelIds) }),
              ),
            }
          : {},
      );
    });
  return portableAlertsSchema.parse({ version: 1, rules });
}
