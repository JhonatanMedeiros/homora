import type { DatabaseSync } from 'node:sqlite';
import {
  INCIDENT_UPDATES_MAX,
  MANUAL_INCIDENT_REASON,
  type Incident,
  type IncidentUpdate,
} from '@homora/shared';
import {
  countUpdates,
  findIncident,
  inTransaction,
  insertUpdate,
  IncidentUpdateError,
  listUpdates,
  monitorOf,
  readUpdate,
  type IncidentAudit,
  type IncidentAuthor,
  type UpdateInput,
} from './incident-update-rows.js';

export {
  IncidentUpdateError,
  incidentMessageSchema,
  type IncidentAudit,
  type IncidentAuthor,
  type UpdateInput,
} from './incident-update-rows.js';

type Edit = { message?: string; isPublic?: boolean };
type OnReported = (
  kind: 'reported' | 'reported-resolved',
  incident: Incident,
  update: IncidentUpdate,
) => void;

function requireIncident(db: DatabaseSync, serviceId: number, incidentId: number) {
  const incident = findIncident(db, serviceId, incidentId);
  if (!incident) throw new IncidentUpdateError('incident-not-found');
  return incident;
}

function requireUpdate(db: DatabaseSync, incident: Incident, updateId: number) {
  const update = readUpdate(db, incident, updateId);
  if (!update) throw new IncidentUpdateError('update-not-found');
  return update;
}

/** Opens a manual incident with its first update. One may be open per monitor at a time. */
function report(
  db: DatabaseSync,
  serviceId: number,
  input: UpdateInput,
  author: IncidentAuthor,
  audit: IncidentAudit,
  now: number,
  onReported?: OnReported,
): { incident: Incident; update: IncidentUpdate } {
  if (input.phase === 'resolved') throw new IncidentUpdateError('report-cannot-resolve');
  return inTransaction(db, () => {
    if (!db.prepare('SELECT 1 FROM monitors WHERE id=?').get(serviceId))
      throw new IncidentUpdateError('service-not-found');
    const open = db
      .prepare(
        "SELECT 1 FROM service_incidents WHERE service_id=? AND origin='manual' AND ended_at IS NULL",
      )
      .get(serviceId);
    if (open) throw new IncidentUpdateError('manual-incident-open');
    const incidentId = Number(
      db
        .prepare(
          "INSERT INTO service_incidents(service_id,started_at,reason,http_status,failed_checks,origin) VALUES(?,?,?,NULL,0,'manual')",
        )
        .run(serviceId, now, MANUAL_INCIDENT_REASON).lastInsertRowid,
    );
    const updateId = insertUpdate(db, incidentId, input, author, now);
    audit({ action: 'incident-report', detail: `${serviceId}:${incidentId}:${input.phase}` });
    const incident = requireIncident(db, serviceId, incidentId);
    const update = requireUpdate(db, incident, updateId);
    onReported?.('reported', incident, update);
    return { incident, update };
  });
}

/**
 * Adds an update. On an open manual incident a `resolved` update closes it; on a measured
 * incident every phase is a note, because only the monitor's checks close it.
 */
function add(
  db: DatabaseSync,
  target: { serviceId: number; incidentId: number },
  input: UpdateInput,
  author: IncidentAuthor,
  audit: IncidentAudit,
  options: {
    now: number;
    proposalId?: string;
    onResolved?: (id: number, at: number) => void;
    onReported?: OnReported;
  },
): { incident: Incident; update: IncidentUpdate; resolved: boolean } {
  const { serviceId, incidentId } = target;
  return inTransaction(db, () => {
    const incident = requireIncident(db, serviceId, incidentId);
    if (countUpdates(db, incidentId) >= INCIDENT_UPDATES_MAX)
      throw new IncidentUpdateError('too-many-updates');
    // A reported incident's first update is its report and cannot already be the resolution.
    const at = Math.max(options.now, incident.startedAt);
    const updateId = insertUpdate(db, incidentId, input, author, at);
    const resolved =
      incident.origin === 'manual' && incident.endedAt === null && input.phase === 'resolved';
    if (resolved) {
      db.prepare('UPDATE service_incidents SET ended_at=? WHERE id=?').run(at, incidentId);
      options.onResolved?.(incidentId, at);
    }
    const proposal = options.proposalId ? `:${options.proposalId}` : '';
    audit({
      action: 'incident-update',
      detail: `${serviceId}:${incidentId}:${input.phase}${proposal}`,
    });
    const after = requireIncident(db, serviceId, incidentId);
    const update = requireUpdate(db, after, updateId);
    if (resolved) options.onReported?.('reported-resolved', after, update);
    return { incident: after, update, resolved };
  });
}

/** Changes the text or visibility of an update; never its phase or time. */
function edit(
  db: DatabaseSync,
  target: { serviceId: number; incidentId: number; updateId: number },
  change: Edit,
  audit: IncidentAudit,
  now: number,
): IncidentUpdate {
  const { serviceId, incidentId, updateId } = target;
  return inTransaction(db, () => {
    const incident = requireIncident(db, serviceId, incidentId);
    const before = requireUpdate(db, incident, updateId);
    const message = change.message ?? before.message;
    const isPublic = change.isPublic ?? before.isPublic;
    if (message === before.message && isPublic === before.isPublic) return before;
    db.prepare('UPDATE incident_updates SET message=?,is_public=?,edited_at=? WHERE id=?').run(
      message,
      isPublic ? 1 : 0,
      now,
      updateId,
    );
    audit({
      action: 'incident-update-edit',
      detail: `${serviceId}:${incidentId}:${updateId}:${isPublic ? 'public' : 'private'}`,
    });
    return requireUpdate(db, incident, updateId);
  });
}

function remove(
  db: DatabaseSync,
  target: { serviceId: number; incidentId: number; updateId: number },
  audit: IncidentAudit,
): void {
  const { serviceId, incidentId, updateId } = target;
  inTransaction(db, () => {
    const update = requireUpdate(db, requireIncident(db, serviceId, incidentId), updateId);
    if (!update.deletable) throw new IncidentUpdateError('update-not-deletable');
    db.prepare('DELETE FROM incident_updates WHERE id=?').run(updateId);
    audit({
      action: 'incident-update-delete',
      detail: `${serviceId}:${incidentId}:${updateId}:${update.phase}`,
    });
  });
}

/** What an agent reads: authors are kinds, never names. */
function updatesForAgents(db: DatabaseSync, serviceId: number, incidentId: number) {
  const incident = findIncident(db, serviceId, incidentId);
  return (incident ? listUpdates(db, incident) : []).map((update) => ({
    phase: update.phase,
    message: update.message,
    isPublic: update.isPublic,
    author: update.author.kind,
    createdAt: update.createdAt,
    editedAt: update.editedAt,
  }));
}

/**
 * What people write about incidents, and incidents they report by hand (ADR 0044). The monitor
 * never reads these: a reported incident opens with its first update and closes only with a
 * `resolved` one, and updates on a measured incident are notes that never close it.
 */
export function createIncidentUpdateStore(
  db: DatabaseSync,
  onResolved?: (id: number, at: number) => void,
  onReported?: OnReported,
) {
  return {
    findIncident: (serviceId: number, incidentId: number) =>
      findIncident(db, serviceId, incidentId),
    monitorOf: (serviceId: number) => monitorOf(db, serviceId),
    /** Oldest first; null when the incident is not this monitor's. */
    list(serviceId: number, incidentId: number): IncidentUpdate[] | null {
      const incident = findIncident(db, serviceId, incidentId);
      return incident ? listUpdates(db, incident) : null;
    },
    forAgents: (serviceId: number, incidentId: number) =>
      updatesForAgents(db, serviceId, incidentId),
    report: (
      serviceId: number,
      input: UpdateInput,
      author: IncidentAuthor,
      audit: IncidentAudit,
      now = Date.now(),
    ) => report(db, serviceId, input, author, audit, now, onReported),
    add: (
      serviceId: number,
      incidentId: number,
      input: UpdateInput,
      author: IncidentAuthor,
      audit: IncidentAudit,
      now = Date.now(),
      proposalId?: string,
    ) =>
      add(db, { serviceId, incidentId }, input, author, audit, {
        now,
        proposalId,
        onResolved,
        onReported,
      }),
    edit: (
      serviceId: number,
      incidentId: number,
      updateId: number,
      change: Edit,
      audit: IncidentAudit,
      now = Date.now(),
    ) => edit(db, { serviceId, incidentId, updateId }, change, audit, now),
    remove: (serviceId: number, incidentId: number, updateId: number, audit: IncidentAudit) =>
      remove(db, { serviceId, incidentId, updateId }, audit),
  };
}
