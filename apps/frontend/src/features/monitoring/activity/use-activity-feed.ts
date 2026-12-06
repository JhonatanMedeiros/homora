import { useCallback, useEffect, useState } from 'react';
import type { ActivityEvent, ActivityKind, ActivityOutcome, ActivityPage } from './activity-model';
import { account } from '@homora/contracts';
import { api } from '@/lib/api-client';

export function useActivityFeed(kind: 'all' | ActivityKind, outcome: 'all' | ActivityOutcome) {
  const [events, setEvents] = useState<ActivityEvent[] | null>(null);
  const [next, setNext] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const fetchPage = useCallback(
    (before?: number): Promise<ActivityPage | null> => {
      const query = {
        ...(kind === 'all' ? {} : { kind }),
        ...(outcome === 'all' ? {} : { outcome }),
        ...(before === undefined ? {} : { before }),
      };
      return api.request(account.activity, { query }).catch(() => null);
    },
    [kind, outcome],
  );

  useEffect(() => {
    let active = true;
    void fetchPage().then((page) => {
      if (!active) return null;
      setFailed(page === null);
      if (page) {
        setEvents(page.events);
        setNext(page.nextBefore);
      }
      return null;
    });
    return () => {
      active = false;
    };
  }, [fetchPage]);

  const loadMore = useCallback(async () => {
    if (next === null) return;
    setLoadingMore(true);
    const page = await fetchPage(next);
    setLoadingMore(false);
    if (!page) {
      setFailed(true);
      return;
    }
    setEvents((current) => [...(current ?? []), ...page.events]);
    setNext(page.nextBefore);
  }, [fetchPage, next]);

  return { events, next, failed, loadingMore, loadMore };
}
