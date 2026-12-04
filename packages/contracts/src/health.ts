import { dto } from './common.js';
import { defineRoute } from './route.js';

/** Readiness for containers and monitors; answers 503 with the same body when unhealthy. */
export type Health = {
  status: 'ok' | 'unhealthy';
  version: string;
  commit: string | null;
  releaseTag: string | null;
  schemaVersion: number | null;
  database: 'ok' | 'error';
  monitor: { status: string; lastCycleAgeSeconds: number | null };
};

export const health = defineRoute({
  method: 'GET',
  path: '/api/health',
  access: 'public',
  response: dto<Health>(),
});
