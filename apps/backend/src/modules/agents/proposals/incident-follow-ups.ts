import type { DatabaseSync } from 'node:sqlite';
import { and, eq, isNull } from 'drizzle-orm';
import { serviceIncidents, syncDatabase } from '@homora/db';
import { createIncidentUpdateStore } from '../../monitoring/index.js';
import { cancelIncidentFollowUps, enqueueReportedIncident } from '../../notifications/index.js';
import type { ManagedChange } from './managed-proposals.js';

/** The open manual incident an approval is about to resolve, read before it is applied. */
export function closingIncidentId(db: DatabaseSync, input: ManagedChange) {
  if (input.kind !== 'incident-update' || input.change.phase !== 'resolved') return null;
  const open = syncDatabase(db)
    .select({ id: serviceIncidents.id })
    .from(serviceIncidents)
    .where(
      and(
        eq(serviceIncidents.id, input.change.incidentId),
        eq(serviceIncidents.serviceId, input.change.serviceId),
        eq(serviceIncidents.origin, 'manual'),
        isNull(serviceIncidents.endedAt),
      ),
    )
    .get();
  return open ? input.change.incidentId : null;
}

/** What an applied incident change still owes: stopping reminders and telling the channels. */
export function followIncidentChange(
  db: DatabaseSync,
  input: ManagedChange,
  affectedId: number | null | undefined,
  closingId: number | null,
) {
  if (closingId !== null) cancelIncidentFollowUps(db, closingId, Date.now());
  if (input.kind !== 'incident-report' && (input.kind !== 'incident-update' || closingId === null))
    return;
  const incidentId = input.kind === 'incident-report' ? affectedId : closingId;
  if (incidentId === null || incidentId === undefined) throw new Error('Reported incident missing');
  const serviceId = input.change.serviceId;
  const store = createIncidentUpdateStore(db);
  const incident = store.findIncident(serviceId, incidentId);
  const updates = store.list(serviceId, incidentId);
  const update = input.kind === 'incident-report' ? updates?.[0] : updates?.at(-1);
  if (!incident || !update) throw new Error('Reported incident missing');
  enqueueReportedIncident(
    db,
    input.kind === 'incident-report' ? 'reported' : 'reported-resolved',
    incident,
    update,
  );
}
