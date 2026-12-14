import { createHash } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { and, eq, isNull } from 'drizzle-orm';
import { serviceIncidents, syncDatabase } from '@homora/db';
import { createProposalRegistry, type ChangeOf } from '../../../core/proposals-engine.js';
import {
  connectionDeleteProposal,
  connectionSetupProposal,
  widgetProposal,
} from '../../integrations/index.js';
import {
  incidentReportProposal,
  incidentUpdateProposal,
  maintenanceProposal,
  probeProposal,
  publicVisibilityProposal,
} from '../../monitoring/index.js';
import { contentProposals } from './content-proposals.js';
import { cancelIncidentFollowUps, enqueueReportedIncident } from '../../notifications/index.js';
import { createIncidentUpdateStore } from '../../monitoring/index.js';
import { configurationProposals } from './configuration-proposals.js';
import {
  acknowledgementProposal,
  cardOrderProposal,
  groupProposal,
  hostLinkProposal,
  linkProposal,
  pinProposal,
  tagProposal,
} from '../../services/index.js';

export {
  acknowledgementChangeSchema,
  cardOrderSchema,
  groupChangeSchema,
  pinChangeSchema,
  resourceLinkChangeSchema,
  serviceTagsChangeSchema,
} from '../../services/index.js';
export {
  incidentReportChangeSchema,
  incidentUpdateChangeSchema,
  maintenanceChangeSchema,
  probeChangeSchema,
  publicVisibilityChangeSchema,
} from '../../monitoring/index.js';
export { pageChangeSchema } from './content-proposals.js';
export { connectionSetupSchema, widgetChangeSchema } from '../../integrations/index.js';

/** Every kind an agent may propose. Each module owns the kinds of the rows it writes. */
const handlers = [
  probeProposal,
  tagProposal,
  acknowledgementProposal,
  linkProposal,
  pinProposal,
  ...contentProposals,
  groupProposal,
  cardOrderProposal,
  widgetProposal,
  connectionSetupProposal,
  connectionDeleteProposal,
  hostLinkProposal,
  maintenanceProposal,
  publicVisibilityProposal,
  incidentUpdateProposal,
  incidentReportProposal,
  ...configurationProposals,
] as const;
const registry = createProposalRegistry(handlers);

export const managedChangeSchema = registry.changeSchema;
export type ManagedChange = ChangeOf<typeof handlers>;

/**
 * Changes that touch one row on their own: their base hash covers only that row, so approving one
 * does not invalidate the others waiting in the queue (a global configuration version would).
 */
export const isIndependentChange = (change?: ManagedChange) => registry.isIndependent(change);

/** This covers every row involved in these changes, including changes made by the web API. */
export function managedSnapshot(db: DatabaseSync) {
  return {
    groups: db.prepare('SELECT id,name,position,columns FROM service_groups ORDER BY id').all(),
    services: db
      .prepare(
        'SELECT id,name,url,category,description,icon,position,allow_private,check_type,check_interval,expected_status,check_path,host_connection_id,host_node,host_vmid,host_type FROM service_cards ORDER BY id',
      )
      .all(),
    widgets: db
      .prepare(
        'SELECT id,integration_id,type,name,public_config,service_id FROM integration_widgets ORDER BY id',
      )
      .all(),
    connections: db
      .prepare(
        'SELECT id,type,name,public_config,secret_ref,certificate_ref FROM integration_instances ORDER BY id',
      )
      .all(),
  };
}
export function managedHash(db: DatabaseSync) {
  return createHash('sha256')
    .update(JSON.stringify(managedSnapshot(db)))
    .digest('hex');
}
/**
 * Called inside an existing write transaction. All validation is repeated at approval.
 * `authorId` is the proposing agent, known only when an approved proposal is applied.
 */
export function applyManagedChange(db: DatabaseSync, input: ManagedChange, authorId = 'pending') {
  const closingId =
    input.kind === 'incident-update' &&
    input.change.phase === 'resolved' &&
    syncDatabase(db)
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
      .get()
      ? input.change.incidentId
      : null;
  const affectedId = registry.apply(db, input, authorId);
  if (closingId !== null) cancelIncidentFollowUps(db, closingId, Date.now());
  if (
    input.kind === 'incident-report' ||
    (input.kind === 'incident-update' && closingId !== null)
  ) {
    const incidentId = input.kind === 'incident-report' ? affectedId : closingId;
    if (incidentId === null || incidentId === undefined)
      throw new Error('Reported incident missing');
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
  return affectedId;
}
