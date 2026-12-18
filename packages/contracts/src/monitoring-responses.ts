import { z } from 'zod';
import { AVAILABILITIES } from '@homora/device-contract';
import {
  CHECK_TYPES,
  INCIDENT_ORIGINS,
  INCIDENT_PHASES,
  UPTIME_RANGES,
  type EvidenceBundle,
  type Incident,
  type IncidentUpdate,
  type LatencySeries,
  type Maintenance,
  type MonitorSettings,
  type Probe,
  type ServiceInsights,
  type StatusOverview,
} from '@homora/shared';
import { shaped } from './common.js';
import type {
  IncidentInvestigation,
  MaintenanceFollowed,
  MaintenanceSummary,
  MonitoringCoverage,
  MonitoringTrust,
  OperationalSummary,
  ServiceStateExplanation,
} from './monitoring.js';

/** What the monitoring routes answer; the types live with their routes or in `@homora/shared`. */
export const monitoringTrustResponse = shaped<MonitoringTrust>()(
  z.object({
    certificates: z.array(
      z.object({ subject: z.string(), validFrom: z.string(), validTo: z.string() }),
    ),
    invalid: z.boolean(),
  }),
);

export const monitoringCoverageSchema = shaped<MonitoringCoverage>()(
  z.object({
    evaluatedAt: z.string(),
    total: z.number(),
    truncated: z.boolean(),
    items: z.array(
      z.object({
        id: z.number(),
        kind: z.enum(['service', 'probe']),
        reason: z.enum(['missing-target', 'stale', 'unknown', 'blocked', 'maintenance']),
        observedAt: z.string().nullable(),
        link: z.string(),
      }),
    ),
  }),
);

const evidenceBase = {
  id: z.string(),
  version: z.literal(1),
  source: z.string(),
  subject: z.object({ type: z.string(), id: z.string() }),
  evaluatedAt: z.string(),
  summary: z.string(),
  link: z.string().nullable(),
  attributes: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])),
};
export const evidenceBundleSchema = shaped<EvidenceBundle>()(
  z
    .object({
      version: z.literal(1),
      evaluatedAt: z.string(),
      items: z.array(
        z.discriminatedUnion('kind', [
          z.object({
            ...evidenceBase,
            kind: z.literal('fact'),
            confidence: z.literal('confirmed'),
            observedAt: z.string(),
            freshness: z.enum(['fresh', 'stale', 'historical']),
            window: z.object({ from: z.string(), to: z.string() }).optional(),
          }),
          z.object({
            ...evidenceBase,
            kind: z.literal('hypothesis'),
            confidence: z.literal('inferred'),
            observedAt: z.string().nullable(),
            freshness: z.enum(['fresh', 'stale', 'unknown', 'historical']),
            evidenceIds: z.array(z.string()),
          }),
          z.object({
            ...evidenceBase,
            kind: z.literal('unknown'),
            confidence: z.literal('unknown'),
            observedAt: z.null(),
            freshness: z.literal('unknown'),
            missing: z.array(z.string()),
          }),
        ]),
      ),
    })
    .meta({ id: 'EvidenceBundle' }),
);

export const operationalSummarySchema = shaped<OperationalSummary>()(
  z.object({
    from: z.string(),
    to: z.string(),
    truncated: z.boolean(),
    evidence: evidenceBundleSchema,
    monitors: z.array(
      z.object({
        monitorId: z.number(),
        opened: z.number(),
        recovered: z.number(),
        total: z.number(),
      }),
    ),
    monitorsTruncated: z.boolean(),
  }),
);

export const incidentInvestigationSchema = shaped<IncidentInvestigation>()(
  z.object({
    incidentId: z.number(),
    monitorId: z.number(),
    from: z.string().nullable(),
    to: z.string().nullable(),
    truncated: z.boolean(),
    evidence: evidenceBundleSchema,
  }),
);

export const monitorSettingsResponse = shaped<MonitorSettings>()(
  z.object({
    failureThreshold: z.number(),
    recoveryThreshold: z.number(),
    degradedLatencyMs: z.number().nullable(),
  }),
);

export const incidentSchema = shaped<Incident>()(
  z
    .object({
      id: z.number(),
      serviceId: z.number(),
      startedAt: z.number(),
      endedAt: z.number().nullable(),
      reason: z.string(),
      httpStatus: z.number().nullable(),
      failedChecks: z.number(),
      origin: z.enum(INCIDENT_ORIGINS),
    })
    .meta({ id: 'IncidentRecord' }),
);

export const incidentUpdateResponse = shaped<IncidentUpdate>()(
  z.object({
    id: z.number(),
    incidentId: z.number(),
    phase: z.enum(INCIDENT_PHASES),
    message: z.string(),
    isPublic: z.boolean(),
    author: z.object({ kind: z.enum(['user', 'agent']), name: z.string().nullable() }),
    createdAt: z.number(),
    editedAt: z.number().nullable(),
    deletable: z.boolean(),
  }),
);

export const statusOverviewSchema = shaped<StatusOverview>()(
  z.object({
    generatedAt: z.string(),
    settings: z.record(z.number(), monitorSettingsResponse),
    measurement: z
      .object({
        startedAt: z.number(),
        reason: z.string(),
        failing: z.number(),
        measured: z.number(),
      })
      .nullable()
      .optional(),
    open: z.record(z.number(), incidentSchema),
    incidents7d: z.number(),
    incidentsPrevious7d: z.number(),
    mttrMs: z.number().nullable(),
    longestCleanMs: z.number(),
    sla: z.object({ targetPct: z.number(), actualPct: z.number().nullable() }),
  }),
);

const percentiles = {
  p50: z.number().nullable(),
  p95: z.number().nullable(),
  max: z.number().nullable(),
};
export const latencySeriesSchema = shaped<LatencySeries>()(
  z.object({
    range: z.enum(UPTIME_RANGES),
    bucketMs: z.number(),
    start: z.number(),
    points: z.array(z.object({ start: z.number(), ...percentiles, checks: z.number() })),
    ...percentiles,
  }),
);

export const serviceInsightsSchema = shaped<ServiceInsights>()(
  z.object({
    generatedAt: z.number(),
    heat: z.array(
      z.object({ hour: z.number(), up: z.number(), down: z.number(), unknown: z.number() }),
    ),
    reasons: z.array(
      z.object({ reason: z.string(), httpStatus: z.number().nullable(), count: z.number() }),
    ),
    recent: z.array(
      z.object({
        observedAt: z.number(),
        status: z.enum(AVAILABILITIES),
        reason: z.string(),
        httpStatus: z.number().nullable(),
        latencyMs: z.number().nullable(),
      }),
    ),
  }),
);

export const probeSchema = shaped<Probe>()(
  z
    .object({
      id: z.number(),
      name: z.string(),
      address: z.string(),
      checkType: z.enum(CHECK_TYPES),
      checkInterval: z.number().nullable(),
      expectedStatus: z.string().nullable(),
      checkMatch: z.string().nullable(),
      allowPrivate: z.boolean(),
      isPublic: z.boolean(),
      connectivityReference: z.boolean(),
      agent: z.object({ sourceId: z.string(), name: z.string() }).nullable(),
    })
    .meta({ id: 'ProbeSettings' }),
);

export const maintenanceResponse = shaped<Maintenance>()(
  z.object({
    id: z.number(),
    serviceId: z.number(),
    startsAt: z.number(),
    endsAt: z.number(),
    note: z.string(),
  }),
);

export const maintenanceSummarySchema = shaped<MaintenanceSummary>()(
  z.object({
    state: z.enum(['pending', 'insufficient', 'available', 'unavailable']),
    observedAt: z.string().nullable(),
    evaluatedAt: z.string(),
    validUntil: z.string().optional(),
  }),
);

const followedReading = z
  .object({ status: z.enum(['available', 'unavailable']), observedAt: z.string() })
  .nullable();
export const maintenanceFollowedSchema = shaped<MaintenanceFollowed>()(
  z.object({
    hypothesis: z.literal(true),
    evaluatedAt: z.string(),
    truncated: z.boolean(),
    items: z.array(
      z.object({
        id: z.number(),
        name: z.string(),
        depth: z.number(),
        baseline: followedReading,
        first: followedReading,
        state: z.enum(['waiting', 'recovered', 'failing', 'no-reading']),
        dueBy: z.string().nullable(),
      }),
    ),
  }),
);

export const serviceStateExplanationSchema = shaped<ServiceStateExplanation>()(
  z.object({
    id: z.number(),
    kind: z.enum(['service', 'probe']),
    evaluatedAt: z.string(),
    cause: z.enum([
      'ok',
      'no-target',
      'blocked',
      'maintenance',
      'stale',
      'agent-late',
      'not-checked',
    ]),
    openAddress: z.string().nullable(),
    target: z.string().nullable(),
    source: z.discriminatedUnion('kind', [
      z.object({ kind: z.literal('homora') }),
      z.object({ kind: z.literal('agent'), name: z.string() }),
    ]),
    observedAt: z.string().nullable(),
    ageSeconds: z.number().nullable(),
    intervalSeconds: z.number(),
    reading: z
      .object({ status: z.enum(['available', 'unavailable', 'unknown']), reason: z.string() })
      .nullable(),
  }),
);
