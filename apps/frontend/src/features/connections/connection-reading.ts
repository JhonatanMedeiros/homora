import { z } from 'zod';
import { integrations } from '@homora/contracts';
import { api } from '@/lib/api-client';

/** Each integration reads its own data shape; the answer wraps it with when it was read. */
const reading = z.looseObject({ data: z.unknown(), checkedAt: z.string().optional() });

const routes = {
  data: integrations.data,
  guests: integrations.guests,
  resources: integrations.resources,
};
export type ConnectionEndpoint = keyof typeof routes;

/**
 * What a connection answered (`data` by default, or its guests or resources inventory). An answer
 * without the envelope is a failed read.
 */
export async function readConnection(
  id: number,
  signal?: AbortSignal,
  endpoint: ConnectionEndpoint = 'data',
  refresh = false,
) {
  const answer = await api.request(routes[endpoint], {
    params: { id },
    ...(refresh ? { query: { refresh: 'true' as const } } : {}),
    signal,
  });
  return reading.parse(answer);
}
