import { useEffect, useState } from 'react';
import type { ActivityEvent } from '@/features/monitoring/activity/activity-model';
import { account } from '@homora/contracts';
import { api } from '@/lib/api-client';

/** The latest audited proposal events, to show each agent's recent activity. `null` while loading. */
export function useAgentActivity(refreshKey: unknown) {
  const [events, setEvents] = useState<ActivityEvent[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    api
      .request(account.activity, { query: { kind: 'proposal', limit: 100 } })
      .catch(() => null)
      .then((page) => !cancelled && setEvents(page?.events ?? []));
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);
  return events;
}
