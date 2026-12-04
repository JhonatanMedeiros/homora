import { z } from 'zod';
import type {
  EvidenceBundle,
  Incident,
  IncidentUpdate,
  IncidentUpdates,
  LatencySeries,
  Maintenance,
  MaintenanceOverview,
  MonitorSettings,
  Probe,
  ServiceInsights,
  StatusOverview,
} from '@homora/shared';
import { dto, idParams, listOf, numericId } from './common.js';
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
    response: dto<MonitoringTrust>(),
  }),
  setTrust: defineRoute({
    method: 'PUT',
    path: '/api/monitoring/trust',
    access: 'session',
    body: monitoringTrustSchema,
    invalid: 'invalid-ca',
    response: dto<MonitoringTrust>(),
  }),
  removeTrust: defineRoute({
    method: 'DELETE',
    path: '/api/monitoring/trust',
    access: 'session',
    response: dto<MonitoringTrust>(),
  }),
  coverage: defineRoute({
    method: 'GET',
    path: '/api/monitoring/coverage',
    access: 'session',
    response: dto<MonitoringCoverage>(),
  }),
  operationalSummary: defineRoute({
    method: 'GET',
    path: '/api/operational-summary',
    access: 'session',
    query: z.object({ range: z.enum(['24h', '7d']).default('24h') }).strict(),
    invalid: 'invalid-query',
    response: dto<OperationalSummary>(),
  }),
  statusOverview: defineRoute({
    method: 'GET',
    path: '/api/status-overview',
    access: 'session',
    response: dto<StatusOverview>(),
  }),
  setSettings: defineRoute({
    method: 'PUT',
    path: '/api/services/:id/monitoring',
    access: 'session',
    params: idParams,
    ...service,
    body: monitorSettingsSchema,
    response: dto<MonitorSettings>(),
  }),
  latency: defineRoute({
    method: 'GET',
    path: '/api/services/:id/latency',
    access: 'session',
    // The query is checked before the id.
    params: rawId,
    query: latencyQuerySchema,
    invalid: 'invalid-query',
    response: dto<LatencySeries>(),
  }),
  insights: defineRoute({
    method: 'GET',
    path: '/api/services/:id/insights',
    access: 'session',
    params: idParams,
    ...service,
    response: dto<ServiceInsights>(),
  }),
};

export const probes = {
  list: defineRoute({
    method: 'GET',
    path: '/api/probes',
    access: 'session',
    response: listOf<Probe>(),
  }),
  create: defineRoute({
    method: 'POST',
    path: '/api/probes',
    access: 'session',
    body: probeBodySchema,
    response: dto<Probe>(),
    status: 201,
  }),
  update: defineRoute({
    method: 'PUT',
    path: '/api/probes/:id',
    access: 'session',
    params: idParams,
    invalidParams: { status: 404, code: 'probe-not-found' },
    body: probeBodySchema,
    response: dto<Probe>(),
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
    response: dto<IncidentList>(),
  }),
  get: defineRoute({
    method: 'GET',
    path: '/api/services/:id/incidents/:incidentId',
    access: 'session',
    params: incidentParams,
    invalidParams: { status: 404, code: 'not-found' },
    response: dto<Incident>(),
  }),
  investigation: defineRoute({
    method: 'GET',
    path: '/api/incidents/:id/investigation',
    access: 'session',
    params: rawId,
    query: z.object({}).strict(),
    invalid: 'invalid-query',
    response: dto<IncidentInvestigation>(),
  }),
  report: defineRoute({
    method: 'POST',
    path: '/api/services/:id/incidents',
    access: 'session',
    params: idParams,
    ...service,
    body: incidentReportSchema,
    response: dto<IncidentReport>(),
    status: 201,
  }),
  updates: defineRoute({
    method: 'GET',
    path: UPDATES,
    access: 'session',
    params: incidentParams,
    invalidParams: { status: 404, code: 'incident-not-found' },
    response: dto<IncidentUpdates>(),
  }),
  addUpdate: defineRoute({
    method: 'POST',
    path: UPDATES,
    access: 'session',
    params: incidentParams,
    invalidParams: { status: 404, code: 'incident-not-found' },
    body: incidentUpdateSchema,
    response: dto<IncidentReport>(),
    status: 201,
  }),
  editUpdate: defineRoute({
    method: 'PATCH',
    path: `${UPDATES}/:updateId`,
    access: 'session',
    params: updateParams,
    invalidParams: { status: 404, code: 'update-not-found' },
    body: incidentUpdateEditSchema,
    response: dto<IncidentUpdate>(),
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
    response: dto<MaintenanceOverview>(),
  }),
  ofService: defineRoute({
    method: 'GET',
    path: '/api/services/:id/maintenance',
    access: 'session',
    params: idParams,
    ...service,
    response: dto<MaintenanceOverview>(),
  }),
  summary: defineRoute({
    method: 'GET',
    path: '/api/services/:id/maintenance/:windowId/summary',
    access: 'session',
    params: z.strictObject({ id: numericId, windowId: numericId }),
    invalidParams: { status: 404, code: 'maintenance-not-found' },
    response: dto<MaintenanceSummary>(),
  }),
  create: defineRoute({
    method: 'POST',
    path: '/api/services/:id/maintenance',
    access: 'session',
    params: idParams,
    ...service,
    body: maintenanceSchema,
    response: dto<Maintenance>(),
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
