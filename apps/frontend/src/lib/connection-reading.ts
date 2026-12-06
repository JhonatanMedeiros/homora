import { integrations } from '@homora/contracts';
import { api } from '@/lib/api-client';

const routes = {
  data: integrations.data,
  guests: integrations.guests,
  resources: integrations.resources,
};
export type ConnectionEndpoint = keyof typeof routes;

/**
 * What a connection answered: `data` by default, or its guests or resources inventory. Each
 * integration reads its own data shape, so missing data is reported by the caller as invalid.
 */
export function readConnection(
  id: number,
  signal?: AbortSignal,
  endpoint: ConnectionEndpoint = 'data',
  refresh = false,
) {
  return api.request(routes[endpoint], {
    params: { id },
    ...(refresh ? { query: { refresh: 'true' as const } } : {}),
    signal,
  });
}
