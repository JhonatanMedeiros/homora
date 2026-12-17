import { z } from 'zod';
import type { EvidenceBundle, Incident, IncidentUpdate } from '@homora/shared';
import { idParams, numericId } from './common.js';
import * as answers from './monitoring-responses.js';
import { defineRoute } from './route.js';
import {
  incidentQuerySchema,
  incidentReportSchema,
  incidentUpdateEditSchema,
  incidentUpdateSchema,
  latencyQuerySchema,
  maintenanceSchema,
  monitorSettingsSchema,
  monitoringTrustSchema,
  probeBodySchema,
} from './monitoring-schemas.js';

export type TrustedCertificate = { subject: string; validFrom: string; validTo: string };
/** Extra certificate authorities the monitor trusts; `invalid` when the stored bundle is unreadable. */
export type MonitoringTrust = { certificates: TrustedCertificate[]; invalid: boolean };
export type CoverageItem = {
  id: number;
  kind: 'service' | 'probe';
  reason: 'missing-target' | 'stale' | 'unknown' | 'blocked' | 'maintenance';
  observedAt: string | null;
  link: string;
};
/** Monitors whose state the monitor cannot vouch for, and why. */
export type MonitoringCoverage = {
  evaluatedAt: string;
  total: number;
  truncated: boolean;
  items: CoverageItem[];
};
/** Why one monitor shows its state; addresses carry no credentials, query or fragment. */
export type ServiceStateExplanation = {
  id: number;
  kind: 'service' | 'probe';
  evaluatedAt: string;
  cause: 'ok' | 'no-target' | 'blocked' | 'maintenance' | 'stale' | 'agent-late' | 'not-checked';
  openAddress: string | null;
  target: string | null;
  source: { kind: 'homora' } | { kind: 'agent'; name: string };
  observedAt: string | null;
  ageSeconds: number | null;
  intervalSeconds: number;
  reading: { status: 'available' | 'unavailable' | 'unknown'; reason: string } | null;
};
export type OperationalSummary = {
  from: string;
  to: string;
  truncated: boolean;
  evidence: EvidenceBundle;
  monitors: { monitorId: number; opened: number; recovered: number; total: number }[];
  monitorsTruncated: boolean;
};
export type IncidentInvestigation = {
  incidentId: number;
  monitorId: number;
  from: string | null;
  to: string | null;
  truncated: boolean;
  evidence: EvidenceBundle;
};
export type MaintenanceSummary = {
  state: 'pending' | 'insufficient' | 'available' | 'unavailable';
  observedAt: string | null;
  evaluatedAt: string;
  validUntil?: string;
};
/** One service followed after a window: a hypothesis from recorded links, never proof of impact. */
export type FollowedService = {
  id: number;
  name: string;
  depth: number;
  baseline: { status: 'available' | 'unavailable'; observedAt: string } | null;
  first: { status: 'available' | 'unavailable'; observedAt: string } | null;
  state: 'waiting' | 'recovered' | 'failing' | 'no-reading';
  dueBy: string | null;
};
export type MaintenanceFollowed = {
  hypothesis: true;
  evaluatedAt: string;
  truncated: boolean;
  items: FollowedService[];
};
export type IncidentList = { incidents: Incident[]; nextBefore?: number | null };
export type IncidentReport = { incident: Incident; update: IncidentUpdate };

const service = { invalidParams: { status: 404, code: 'service-not-found' } } as const;
/** Path parameters that a route checks itself, to keep the order of its answers. */
const rawId = z.strictObject({ id: z.string() });
const incidentParams = z.strictObject({ id: numericId, incidentId: numericId });
const updateParams = incidentParams.extend({ updateId: numericId });
const UPDATES = '/api/services/:id/incidents/:incidentId/updates';

export const monitoring = {
  trust: defineRoute({
    method: 'GET',
    path: '/api/monitoring/trust',
    access: 'session',
    response: answers.monitoringTrustResponse,
  }),
  setTrust: defineRoute({
    method: 'PUT',
    path: '/api/monitoring/trust',
    access: 'session',
    body: monitoringTrustSchema,
    invalid: 'invalid-ca',
    response: answers.monitoringTrustResponse,
  }),
  removeTrust: defineRoute({
    method: 'DELETE',
    path: '/api/monitoring/trust',
    access: 'session',
    response: answers.monitoringTrustResponse,
  }),
  coverage: defineRoute({
    method: 'GET',
    path: '/api/monitoring/coverage',
    access: 'session',
    response: answers.monitoringCoverageSchema,
  }),
  stateExplanation: defineRoute({
    method: 'GET',
    path: '/api/services/:id/state-explanation',
    access: 'session',
    params: z.strictObject({ id: numericId }),
    ...service,
    response: answers.serviceStateExplanationSchema,
  }),
  operationalSummary: defineRoute({
    method: 'GET',
    path: '/api/operational-summary',
    access: 'session',
    query: z.object({ range: z.enum(['24h', '7d']).default('24h') }).strict(),
    invalid: 'invalid-query',
    response: answers.operationalSummarySchema,
  }),
  statusOverview: defineRoute({
    method: 'GET',
    path: '/api/status-overview',
    access: 'session',
    response: answers.statusOverviewSchema,
  }),
  setSettings: defineRoute({
    method: 'PUT',
    path: '/api/services/:id/monitoring',
    access: 'session',
    params: idParams,
    ...service,
    body: monitorSettingsSchema,
    response: answers.monitorSettingsResponse,
  }),
  latency: defineRoute({
    method: 'GET',
    path: '/api/services/:id/latency',
    access: 'session',
    // The query is checked before the id.
    params: rawId,
    query: latencyQuerySchema,
    invalid: 'invalid-query',
    response: answers.latencySeriesSchema,
  }),
  insights: defineRoute({
    method: 'GET',
    path: '/api/services/:id/insights',
    access: 'session',
    params: idParams,
    ...service,
    response: answers.serviceInsightsSchema,
  }),
};

export const probes = {
  list: defineRoute({
    method: 'GET',
    path: '/api/probes',
    access: 'session',
    response: z.array(answers.probeSchema),
  }),
  create: defineRoute({
    method: 'POST',
    path: '/api/probes',
    access: 'session',
    body: probeBodySchema,
    response: answers.probeSchema,
    status: 201,
  }),
  update: defineRoute({
    method: 'PUT',
    path: '/api/probes/:id',
    access: 'session',
    params: idParams,
    invalidParams: { status: 404, code: 'probe-not-found' },
    body: probeBodySchema,
    response: answers.probeSchema,
  }),
  remove: defineRoute({
    method: 'DELETE',
    path: '/api/probes/:id',
    access: 'session',
    params: idParams,
    invalidParams: { status: 404, code: 'probe-not-found' },
    response: null,
  }),
};

export const incidents = {
  list: defineRoute({
    method: 'GET',
    path: '/api/services/:id/incidents',
    access: 'session',
    // The query is checked before the id.
    params: rawId,
    query: incidentQuerySchema,
    invalid: 'invalid-query',
    response: z.object({
      incidents: z.array(answers.incidentSchema),
      nextBefore: z.number().nullable().optional(),
    }),
  }),
  get: defineRoute({
    method: 'GET',
    path: '/api/services/:id/incidents/:incidentId',
    access: 'session',
    params: incidentParams,
    invalidParams: { status: 404, code: 'not-found' },
    response: answers.incidentSchema,
  }),
  investigation: defineRoute({
    method: 'GET',
    path: '/api/incidents/:id/investigation',
    access: 'session',
    params: rawId,
    query: z.object({}).strict(),
    invalid: 'invalid-query',
    response: answers.incidentInvestigationSchema,
  }),
  report: defineRoute({
    method: 'POST',
    path: '/api/services/:id/incidents',
    access: 'session',
    params: idParams,
    ...service,
    body: incidentReportSchema,
    response: z.object({
      incident: answers.incidentSchema,
      update: answers.incidentUpdateResponse,
    }),
    status: 201,
  }),
  updates: defineRoute({
    method: 'GET',
    path: UPDATES,
    access: 'session',
    params: incidentParams,
    invalidParams: { status: 404, code: 'incident-not-found' },
    response: z.object({ updates: z.array(answers.incidentUpdateResponse) }),
  }),
  addUpdate: defineRoute({
    method: 'POST',
    path: UPDATES,
    access: 'session',
    params: incidentParams,
    invalidParams: { status: 404, code: 'incident-not-found' },
    body: incidentUpdateSchema,
    response: z.object({
      incident: answers.incidentSchema,
      update: answers.incidentUpdateResponse,
    }),
    status: 201,
  }),
  editUpdate: defineRoute({
    method: 'PATCH',
    path: `${UPDATES}/:updateId`,
    access: 'session',
    params: updateParams,
    invalidParams: { status: 404, code: 'update-not-found' },
    body: incidentUpdateEditSchema,
    response: answers.incidentUpdateResponse,
  }),
  removeUpdate: defineRoute({
    method: 'DELETE',
    path: `${UPDATES}/:updateId`,
    access: 'session',
    params: updateParams,
    invalidParams: { status: 404, code: 'update-not-found' },
    response: null,
  }),
};

export const maintenance = {
  list: defineRoute({
    method: 'GET',
    path: '/api/maintenance',
    access: 'session',
    response: z.object({ windows: z.array(answers.maintenanceResponse) }),
  }),
  ofService: defineRoute({
    method: 'GET',
    path: '/api/services/:id/maintenance',
    access: 'session',
    params: idParams,
    ...service,
    response: z.object({ windows: z.array(answers.maintenanceResponse) }),
  }),
  summary: defineRoute({
    method: 'GET',
    path: '/api/services/:id/maintenance/:windowId/summary',
    access: 'session',
    params: z.strictObject({ id: numericId, windowId: numericId }),
    invalidParams: { status: 404, code: 'maintenance-not-found' },
    response: answers.maintenanceSummarySchema,
  }),
  followed: defineRoute({
    method: 'GET',
    path: '/api/services/:id/maintenance/:windowId/followed',
    access: 'session',
    params: z.strictObject({ id: numericId, windowId: numericId }),
    invalidParams: { status: 404, code: 'maintenance-not-found' },
    response: answers.maintenanceFollowedSchema,
  }),
  create: defineRoute({
    method: 'POST',
    path: '/api/services/:id/maintenance',
    access: 'session',
    params: idParams,
    ...service,
    body: maintenanceSchema,
    response: answers.maintenanceResponse,
    status: 201,
  }),
  remove: defineRoute({
    method: 'DELETE',
    path: '/api/maintenance/:id',
    access: 'session',
    params: idParams,
    invalidParams: { status: 404, code: 'maintenance-not-found' },
    response: null,
  }),
};
