import {
  dockerStateSource,
  DOCKER_STATE_DEFAULT_LIMIT,
  DOCKER_STATE_MAX_LIMIT,
} from '@homora/widgets';
import type { WidgetSourceReader } from '@homora/widgets';
import { getWidgetSource } from '@homora/widgets/source-registry';
import { z } from 'zod';
import type { createDockerState } from '../discovery/index.js';

const querySchema = z
  .object({
    source: z.string().max(80).default(''),
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(DOCKER_STATE_MAX_LIMIT)
      .default(DOCKER_STATE_DEFAULT_LIMIT),
  })
  .strict();
type Query = z.infer<typeof querySchema>;

/**
 * Container state is owned by this installation, so its reader lives in the host and ignores the
 * restricted external transport. It has no source cache: discovery state caches its own reads.
 */
export function createDockerStateReader(
  read: ReturnType<typeof createDockerState>['read'],
): WidgetSourceReader<unknown, unknown> {
  return {
    contract: dockerStateSource.contract,
    parseQuery(query) {
      const parsed = querySchema.safeParse(query);
      return parsed.success ? { cacheKey: JSON.stringify(parsed.data), params: parsed.data } : null;
    },
    read: (params) => {
      const { source, limit } = params as Query;
      return read(source, limit);
    },
  };
}

/** Host readers first, then the readers widget modules register. */
export function resolveWidgetSource(...hostReaders: WidgetSourceReader<unknown, unknown>[]) {
  return (contract: string) =>
    hostReaders.find((reader) => reader.contract === contract) ?? getWidgetSource(contract);
}
