import { z } from 'zod';
import { AVAILABILITIES } from '@homora/device-contract';
import {
  CHECK_TYPES,
  LINK_COLORS,
  OPEN_TARGETS,
  STATUS_REASONS,
  UPTIME_RANGES,
  type Dependency,
  type LinkType,
  type LinkTypeUsage,
  type ResourceLink,
  type Service,
  type ServiceStatus,
  type TagsOverview,
  type UptimeSummary,
} from '@homora/shared';
import { shaped } from './common.js';
import { hostLinkSchema } from './service-schemas.js';
import type { Acknowledgement, FailureDetails, HostSuggestions, ServiceGroup } from './services.js';

/** What the card, group, link and dependency routes answer; the types live with their routes. */
export const linkTypeSchema = shaped<LinkType>()(
  z.object({ id: z.number(), name: z.string(), color: z.enum(LINK_COLORS) }),
);
export const linkTypeUsageSchema = shaped<LinkTypeUsage>()(
  linkTypeSchema.extend({ uses: z.number() }),
);

const nullableText = z.string().nullable().optional();
export const serviceSchema = shaped<Service>()(
  z
    .object({
      id: z.number(),
      alias: nullableText,
      openTarget: z.enum(OPEN_TARGETS).optional(),
      name: z.string(),
      url: z.string(),
      category: z.string(),
      description: z.string(),
      icon: z.string().optional(),
      position: z.number().optional(),
      allowPrivate: z.boolean().optional(),
      checkInsecure: z.boolean().optional(),
      checkType: z.enum(CHECK_TYPES).optional(),
      checkInterval: z.number().nullable().optional(),
      expectedStatus: z.union([z.string(), z.number()]).nullable().optional(),
      checkPath: nullableText,
      checkUrl: nullableText,
      checkMatch: nullableText,
      isPublic: z.boolean().optional(),
      host: hostLinkSchema.nullable().optional(),
      hostExternal: z.boolean().optional(),
      pinned: z.boolean().optional(),
      pinnedPosition: z.number().nullable().optional(),
      links: z
        .array(
          z.object({
            id: z.number(),
            url: z.string(),
            name: z.string(),
            openTarget: z.enum(OPEN_TARGETS).nullable(),
            type: linkTypeSchema.nullable(),
          }),
        )
        .optional(),
    })
    .meta({ id: 'Card' }),
);

export const serviceGroupSchema = shaped<ServiceGroup>()(
  z
    .object({
      id: z.number(),
      name: z.string(),
      position: z.number(),
      pageId: z.number().nullable().optional(),
      columns: z.number().nullable().optional(),
    })
    .meta({ id: 'ServiceGroup' }),
);

export const acknowledgementSchema = shaped<Acknowledgement>()(
  z.object({
    incidentId: z.number().nullable(),
    acknowledgedAt: z.number(),
    mutedUntil: z.number().nullable(),
  }),
);

const checkResult = {
  status: z.enum(AVAILABILITIES),
  reason: z.enum(STATUS_REASONS).optional(),
  httpStatus: z.number().nullable().optional(),
  latencyMs: z.number().nullable().optional(),
};
export const serviceStatusSchema = shaped<ServiceStatus>()(
  z.object({
    ...checkResult,
    lastAttempt: z.string().nullable(),
    expectedStatus: z.string().nullable().optional(),
    certExpiresAt: z.number().optional(),
    unmeasured: z.boolean().optional(),
  }),
);

export const failureDetailsSchema = shaped<FailureDetails>()(
  z.object({
    recent: z.array(z.object({ ...checkResult, observedAt: z.number() })),
    failingSince: z.number().nullable(),
    failingSinceIsApproximate: z.boolean(),
    lastSuccess: z.object({ observedAt: z.number(), latencyMs: z.number().nullable() }).nullable(),
  }),
);

export const uptimeSummarySchema = shaped<UptimeSummary>()(
  z.object({
    range: z.enum(UPTIME_RANGES),
    uptimePct: z.number().nullable(),
    checks: z.number(),
    downChecks: z.number(),
    unknownChecks: z.number(),
    lastLatencyMs: z.number().nullable(),
    previousUptimePct: z.number().nullable().optional(),
    p95LatencyMs: z.number().nullable().optional(),
    reconfigured: z.boolean(),
    buckets: z.array(
      z.object({
        start: z.string(),
        status: z.enum(['up', 'down', 'partial', 'unknown']),
        checks: z.number().optional(),
        avgLatencyMs: z.number().nullable().optional(),
        reason: z.string().optional(),
        httpStatus: z.number().nullable().optional(),
      }),
    ),
  }),
);

export const tagsOverviewSchema = shaped<TagsOverview>()(
  z.object({ tags: z.record(z.number(), z.array(z.string())) }),
);

export const hostSuggestionsSchema = shaped<HostSuggestions>()(
  z.object({
    suggestions: z.array(
      z.object({
        serviceId: z.number(),
        candidates: z.array(
          z.object({
            host: hostLinkSchema,
            name: z.string(),
            status: z.string(),
            strength: z.enum(['strong', 'medium']),
            evidence: z.array(
              z.object({
                kind: z.enum(['config-address', 'guest-agent', 'docker-source']),
                address: z.string().optional(),
                origin: z
                  .discriminatedUnion('kind', [
                    z.strictObject({ kind: z.literal('url') }),
                    z.strictObject({
                      kind: z.literal('link'),
                      label: z.string().min(1).max(300),
                    }),
                  ])
                  .optional(),
              }),
            ),
            ambiguous: z.boolean(),
          }),
        ),
      }),
    ),
    unavailableConnections: z.array(z.number()),
  }),
);

export const dependencySchema = shaped<Dependency>()(
  z.object({ serviceId: z.number(), dependsOnId: z.number() }),
);

export const resourceLinkSchema = shaped<ResourceLink>()(
  z.object({
    id: z.number(),
    serviceId: z.number(),
    integrationId: z.number(),
    resourceUuid: z.string(),
    resourceType: z.enum(['application', 'service']),
    seenName: z.string(),
    seenUrl: z.string().nullable(),
  }),
);
