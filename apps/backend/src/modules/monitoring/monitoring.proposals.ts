import { z } from 'zod';
import { CHECK_TYPES, INCIDENT_PHASES, MAINTENANCE_NOTE_MAX } from '@homora/shared';
import { defineProposalHandler } from '../../core/proposals-engine.js';
import { incidentMessageSchema } from './incident-update-rows.js';
import { createIncidentUpdateStore } from './incident-updates.js';

import { createMaintenanceStore } from './maintenance/index.js';
import { createProbeStore } from './probes/index.js';
import { setMonitorPublic } from './public-status/index.js';

const id = z.number().int().safe().positive();
const probeInput = z
  .object({
    name: z.string().max(200),
    address: z.string().max(2100),
    checkType: z.enum(CHECK_TYPES).optional(),
    checkInterval: z.number().int().safe().nullable().optional(),
    expectedStatus: z.string().max(10).nullable().optional(),
    checkMatch: z.string().max(400).nullable().optional(),
    allowPrivate: z.boolean().optional(),
  })
  .strict();

export const probeChangeSchema = z.discriminatedUnion('op', [
  z.object({ op: z.literal('create'), probe: probeInput }).strict(),
  z.object({ op: z.literal('update'), id, probe: probeInput }).strict(),
  z.object({ op: z.literal('delete'), id }).strict(),
]);

/**
 * Public visibility lives in its own proposal on purpose: `isPublic` stays out of ServiceInput and
 * ProbeInput so that creating or editing a monitor can never expose it as a side effect.
 * A connectivity reference stays out for the same reason (ADR 0059): an agent proposal cannot mark
 * or clear one, and an edit that omits the flag leaves it as it is.
 */
export const publicVisibilityChangeSchema = z
  .object({ serviceId: id, isPublic: z.boolean() })
  .strict();

/** An agent proposes a note on an existing incident. */
export const incidentUpdateChangeSchema = z
  .object({
    serviceId: id,
    incidentId: id,
    phase: z.enum(INCIDENT_PHASES),
    message: incidentMessageSchema,
    // Publishing needs public-status:propose (ADR 0048).
    isPublic: z.boolean().optional(),
  })
  .strict();
/** Opens a manual incident with its first update, as "Report incident" does (ADR 0048). */
export const incidentReportChangeSchema = z
  .object({
    serviceId: id,
    phase: z.enum(INCIDENT_PHASES).exclude(['resolved']),
    message: incidentMessageSchema,
    isPublic: z.boolean().optional(),
  })
  .strict();

const maintenanceWindow = {
  serviceId: id,
  startsAt: z.number().int().safe(),
  endsAt: z.number().int().safe(),
  note: z.string().max(MAINTENANCE_NOTE_MAX),
};
export const maintenanceChangeSchema = z.discriminatedUnion('op', [
  z.object({ op: z.literal('create'), ...maintenanceWindow }).strict(),
  z.object({ op: z.literal('cancel'), id, ...maintenanceWindow }).strict(),
]);

export const probeProposal = defineProposalHandler({
  kind: 'probe',
  change: probeChangeSchema,
  independent: () => true,
  apply(db, change) {
    const probes = createProbeStore(db);
    if (change.op === 'create') return probes.create(change.probe).id;
    const done =
      change.op === 'update' ? probes.update(change.id, change.probe) : probes.remove(change.id);
    if (!done) throw new Error('Probe not found');
    return change.id;
  },
});

export const publicVisibilityProposal = defineProposalHandler({
  kind: 'public-visibility',
  change: publicVisibilityChangeSchema,
  independent: () => true,
  apply(db, change) {
    if (!setMonitorPublic(db, change.serviceId, change.isPublic))
      throw new Error('Service not found');
    return change.serviceId;
  },
});

export const incidentUpdateProposal = defineProposalHandler({
  kind: 'incident-update',
  change: incidentUpdateChangeSchema,
  independent: () => true,
  apply(db, change, authorId) {
    // The review records its own audit entry (auditManagedChange), with the person who approved.
    createIncidentUpdateStore(db).add(
      change.serviceId,
      change.incidentId,
      { phase: change.phase, message: change.message, isPublic: change.isPublic ?? false },
      `agent:${authorId}`,
      () => {},
    );
    return change.incidentId;
  },
});

export const incidentReportProposal = defineProposalHandler({
  kind: 'incident-report',
  change: incidentReportChangeSchema,
  independent: () => true,
  apply(db, change, authorId) {
    // The review records its own audit entry (auditManagedChange), with the person who approved.
    return createIncidentUpdateStore(db).report(
      change.serviceId,
      { phase: change.phase, message: change.message, isPublic: change.isPublic ?? false },
      `agent:${authorId}`,
      () => {},
    ).incident.id;
  },
});

export const maintenanceProposal = defineProposalHandler({
  kind: 'maintenance',
  change: maintenanceChangeSchema,
  apply(db, change) {
    const store = createMaintenanceStore(db);
    if (change.op === 'create') {
      if (!change.note.trim()) throw new Error('invalid-window');
      store.create(change.serviceId, change);
      return;
    }
    const current = store
      .upcoming(Date.now(), change.serviceId)
      .find((row) => row.id === change.id);
    if (
      !current ||
      current.startsAt !== change.startsAt ||
      current.endsAt !== change.endsAt ||
      current.note !== change.note
    )
      throw new Error('maintenance-not-found');
    store.remove(change.id);
  },
});
