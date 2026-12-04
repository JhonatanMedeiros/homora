import { useCallback } from 'react';
import { services, type Acknowledgement } from '@homora/contracts';
import { api } from '@/lib/api-client';
import { invalidate, useApiQuery } from '@/lib/server-state';

const none: Record<number, Acknowledgement> = {};

/**
 * Marks put on offline services ("seen" or muted for a while), refreshed every minute. The cache
 * shares them between the Home and the bell, so a mark made in one place shows in the other at once.
 */
export function useAcknowledgements() {
  // Auxiliary: without it nothing is quieted, which is the safe side.
  const { data = none } = useApiQuery(services.acknowledgements, undefined, {
    refetchInterval: 60_000,
  });
  const acknowledge = useCallback(
    async (ids: number[], incidents: Record<number, number | undefined>, muteMinutes?: number) => {
      const results = await Promise.allSettled(
        ids.map((id) =>
          api.request(services.acknowledge, {
            params: { id },
            body: { incidentId: incidents[id] ?? null, ...(muteMinutes ? { muteMinutes } : {}) },
          }),
        ),
      );
      await invalidate(services.acknowledgements);
      return results.every((result) => result.status === 'fulfilled');
    },
    [],
  );
  const clear = useCallback(async (ids: number[]) => {
    const results = await Promise.allSettled(
      ids.map((id) => api.request(services.clearAcknowledgement, { params: { id } })),
    );
    await invalidate(services.acknowledgements);
    return results.every((result) => result.status === 'fulfilled');
  }, []);
  return { marks: data, acknowledge, clear };
}
