import { useEffect, useState, useSyncExternalStore } from 'react';
import { proposals as proposalRoutes } from '@homora/contracts';
import { fetchApi, queryClient, queryKeyOf, useApiQuery } from '@/lib/server-state';

export const PROPOSALS_POLL_MS = 15_000;

// While a person decides a proposal the list holds still, so a poll never moves what they click.
let paused = false;
const listeners = new Set<() => void>();
const subscribePause = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function pauseProposalPolling(value: boolean) {
  paused = value;
  if (value) void queryClient.cancelQueries({ queryKey: queryKeyOf(proposalRoutes.list) });
  listeners.forEach((listener) => listener());
}

/** Reads the proposals again; `force` reads even while a decision holds the list still. */
export async function refreshProposals(force = false) {
  if (paused && !force) return;
  await fetchApi(proposalRoutes.list);
}

const isOpen = (item: { state: string; expiresAt: number }, now: number) =>
  (item.state === 'pending' || item.state === 'stale') && item.expiresAt > now;

/** The proposals every badge and the review page share, polled while one of them is on screen. */
export function useProposals(enabled = true) {
  const holding = useSyncExternalStore(subscribePause, () => paused);
  const { data } = useApiQuery(proposalRoutes.list, undefined, {
    enabled,
    refetchInterval: holding ? false : PROPOSALS_POLL_MS,
  });
  // Re-render when the first open proposal expires, so every count drops at the same moment.
  const [, setExpired] = useState(0);
  useEffect(() => {
    if (!data) return;
    const now = Date.now();
    const next = data.reduce(
      (earliest, item) => (isOpen(item, now) ? Math.min(earliest, item.expiresAt) : earliest),
      Infinity,
    );
    if (!Number.isFinite(next)) return;
    const timer = window.setTimeout(() => setExpired((value) => value + 1), next - now);
    return () => window.clearTimeout(timer);
  }, [data]);
  return enabled ? (data ?? null) : null;
}

/** All badges and the review page derive their counts from the same snapshot. */
export function usePendingProposals(_refreshKey: string, enabled: boolean) {
  const snapshot = useProposals(enabled);
  // oxlint-disable-next-line react/purity -- pending means not yet expired at the time of this render
  const now = Date.now();
  return (snapshot ?? []).filter((item) => isOpen(item, now)).length;
}
