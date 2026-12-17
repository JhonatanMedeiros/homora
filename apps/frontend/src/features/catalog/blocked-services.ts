import { isPrivateHost } from '@/lib/services';

type Candidate = {
  id: number;
  url?: string | null;
  checkUrl?: string | null;
  allowPrivate?: boolean;
};

/**
 * Private network cards without authorization, which the monitor does not poll. Only an estimate
 * for a card the server has not measured yet: once it reports an available or unavailable
 * reading, that reading is the truth. The monitor probes `checkUrl` before `url`, so the address
 * that opens the card says nothing about what was probed.
 */
export function estimateBlockedIds(
  services: readonly Candidate[],
  statuses: Record<number, { status?: string } | undefined>,
): Set<number> {
  const blocked = new Set<number>();
  for (const service of services) {
    const measured = statuses[service.id]?.status;
    if (measured === 'available' || measured === 'unavailable') continue;
    const target = service.checkUrl ?? service.url;
    if (service.allowPrivate !== true && target && isPrivateHost(target)) blocked.add(service.id);
  }
  return blocked;
}
