import { createHash } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { createProposalRegistry, type ChangeOf } from '../../../core/proposals-engine.js';
import {
  connectionDeleteProposal,
  connectionSetupProposal,
  widgetProposal,
} from '../../integrations/index.js';
import { inventoryProposal } from '../../inventory/index.js';
import {
  incidentReportProposal,
  incidentUpdateProposal,
  maintenanceProposal,
  probeProposal,
  publicVisibilityProposal,
} from '../../monitoring/index.js';
import { contentProposals } from './content-proposals.js';
import { configurationProposals } from './configuration-proposals.js';
import { closingIncidentId, followIncidentChange } from './incident-follow-ups.js';
import {
  acknowledgementProposal,
  cardOrderProposal,
  groupProposal,
  hostLinkProposal,
  linkProposal,
  pinProposal,
  serviceLinkProposal,
  tagProposal,
} from '../../services/index.js';

export {
  acknowledgementChangeSchema,
  cardOrderSchema,
  groupChangeSchema,
  pinChangeSchema,
  resourceLinkChangeSchema,
  serviceLinksChangeSchema,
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
  serviceLinkProposal,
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
  inventoryProposal,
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
  const closing = closingIncidentId(db, input);
  const affectedId = registry.apply(db, input, authorId);
  followIncidentChange(db, input, affectedId, closing);
  return affectedId;
}
