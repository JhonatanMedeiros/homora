import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { managedChangeSchema } from './managed-proposals.js';

/** What an approved incident proposal did, so the app notifies and refreshes the public page. */
export type IncidentProposalWrite = {
  kind: 'reported' | 'resolved' | 'changed';
  serviceId: number;
  incidentId: number;
};

type Pending =
  | { kind: 'update'; serviceId: number; incidentId: number; closesOpenReport: boolean }
  | { kind: 'report'; serviceId: number };

const idRow = z.object({ id: z.number() }).optional();
const openReport = (sqlite: DatabaseSync, serviceId: number) =>
  idRow.parse(
    sqlite
      .prepare(
        "SELECT id FROM service_incidents WHERE service_id=? AND origin='manual' AND ended_at IS NULL",
      )
      .get(serviceId),
  );

/**
 * Reads the incident proposals among `diffs` before they are decided, and returns what to announce
 * once they were approved: a report opens, a `resolved` note closes a report, anything else changed.
 */
export function incidentAnnouncements(
  sqlite: DatabaseSync,
  diffs: string[],
  onWrite: (write: IncidentProposalWrite) => void,
) {
  const pending: Pending[] = [];
  for (const diff of diffs) {
    const parsed = managedChangeSchema.safeParse((JSON.parse(diff) as { change?: unknown }).change);
    if (!parsed.success) continue;
    if (parsed.data.kind === 'incident-report')
      pending.push({ kind: 'report', serviceId: parsed.data.change.serviceId });
    if (parsed.data.kind !== 'incident-update') continue;
    const { serviceId, incidentId, phase } = parsed.data.change;
    pending.push({
      kind: 'update',
      serviceId,
      incidentId,
      closesOpenReport: phase === 'resolved' && openReport(sqlite, serviceId)?.id === incidentId,
    });
  }
  return () => {
    for (const item of pending) {
      if (item.kind === 'report') {
        const opened = openReport(sqlite, item.serviceId);
        if (opened) onWrite({ kind: 'reported', serviceId: item.serviceId, incidentId: opened.id });
        continue;
      }
      const closed =
        item.closesOpenReport &&
        sqlite
          .prepare('SELECT 1 FROM service_incidents WHERE id=? AND ended_at IS NOT NULL')
          .get(item.incidentId);
      onWrite({
        kind: closed ? 'resolved' : 'changed',
        serviceId: item.serviceId,
        incidentId: item.incidentId,
      });
    }
  };
}
