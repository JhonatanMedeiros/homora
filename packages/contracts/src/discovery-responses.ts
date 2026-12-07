import { z } from 'zod';
import { CHECK_TYPES } from '@homora/shared';
import { shaped } from './common.js';
import type {
  AgentCheck,
  ContainerStateSettings,
  DiscoveryImport,
  IssuedPushSource,
  LocalDiscovery,
  PushSource,
  SourceSuggestions,
} from './discovery.js';
import { importPlanSchema } from './transfer.js';

/** What Docker discovery answers; the types they match live with the routes in `discovery.ts`. */
const entry = z.object({
  id: z.string(),
  container: z.string(),
  group: z.string(),
  url: z.string(),
  note: z.enum(['loopback', 'internal-name']).optional(),
});
const suggestions = {
  scanned: z.number(),
  entries: z.array(entry),
  skipped: z.array(z.object({ id: z.string(), container: z.string() })).optional(),
  skippedTotal: z.number().optional(),
  rejected: z
    .array(z.object({ id: z.string(), container: z.string(), code: z.string() }))
    .optional(),
  version: z.number(),
  plan: importPlanSchema,
};
export const localDiscovery = shaped<LocalDiscovery>()(
  z.discriminatedUnion('enabled', [
    z.object({ enabled: z.literal(false) }),
    z.object({ enabled: z.literal(true), ...suggestions }),
  ]),
);
export const sourceSuggestions = shaped<SourceSuggestions>()(
  z.object({
    ...suggestions,
    source: z.object({
      id: z.string(),
      name: z.string(),
      receivedAt: z.number().nullable(),
      version: z.number(),
    }),
  }),
);
const reviewResult = z.object({
  id: z.string(),
  container: z.string(),
  status: z.enum(['created', 'duplicate', 'rejected', 'missing']),
  code: z.string().optional(),
});
export const discoveryImport = shaped<DiscoveryImport>()(
  z.union([
    z.object({
      version: z.number(),
      fingerprint: z.string(),
      plan: importPlanSchema,
      results: z.array(reviewResult),
    }),
    z.object({ created: z.number(), plan: importPlanSchema, results: z.array(reviewResult) }),
  ]),
);
export const pushSource = shaped<PushSource>()(
  z.object({
    id: z.string(),
    name: z.string(),
    revoked: z.number(),
    receivedAt: z.number().nullable(),
    stale: z.boolean(),
    state: z.object({ receivedAt: z.number().nullable() }).optional(),
    checksReceivedAt: z.number().nullable().optional(),
    agentMonitors: z.number().optional(),
    checksSilent: z.boolean().optional(),
  }),
);
export const agentCheck = shaped<AgentCheck>()(
  z.object({
    key: z.string(),
    name: z.string(),
    type: z.enum(CHECK_TYPES),
    interval: z.number(),
    reported: z.boolean(),
    monitorId: z.number().nullable(),
    lastResult: z
      .object({
        status: z.enum(['available', 'unavailable', 'unknown']),
        reason: z.string(),
        latencyMs: z.number().nullable(),
        httpStatus: z.number().nullable(),
        receivedAt: z.number(),
        stale: z.boolean(),
      })
      .nullable(),
  }),
);
export const containerStateSettings = shaped<ContainerStateSettings>()(
  z.object({
    local: z.object({ configured: z.boolean(), enabled: z.boolean() }),
    sources: z.array(z.object({ id: z.string(), receivedAt: z.number().nullable() })),
  }),
);
export const issuedPushSource = shaped<IssuedPushSource>()(
  z.object({ id: z.string(), token: z.string() }),
);
