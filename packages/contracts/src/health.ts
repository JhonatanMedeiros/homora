import { z } from 'zod';
import { defineRoute } from './route.js';

/** Readiness for containers and monitors; answers 503 with the same body when unhealthy. */
export const healthSchema = z.object({
  status: z.enum(['ok', 'unhealthy']),
  version: z.string(),
  commit: z.string().nullable(),
  releaseTag: z.string().nullable(),
  schemaVersion: z.number().nullable(),
  database: z.enum(['ok', 'error']),
  monitor: z.object({ status: z.string(), lastCycleAgeSeconds: z.number().nullable() }),
});
export type Health = z.output<typeof healthSchema>;

export const health = defineRoute({
  method: 'GET',
  path: '/api/health',
  access: 'public',
  response: healthSchema,
});
