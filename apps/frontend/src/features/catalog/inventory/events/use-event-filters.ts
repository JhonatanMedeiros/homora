import { useState } from 'react';
import { useSearchParams } from 'react-router';
import {
  NETWORK_EVENT_CATEGORIES,
  NETWORK_EVENT_LIMITS,
  NETWORK_EVENT_PERIODS,
} from '@homora/shared';

/** The filters live in the address, so a view can be linked and survives a reload. */
export function useEventFilters() {
  const [params, setParams] = useSearchParams();
  const [limit, setLimit] = useState<number>(NETWORK_EVENT_LIMITS.pageSize);
  const period = NETWORK_EVENT_PERIODS.find((item) => item === params.get('period')) ?? '24h';
  const category = NETWORK_EVENT_CATEGORIES.find((item) => item === params.get('category'));
  const device = params.get('device') || undefined;
  return {
    period,
    category,
    device,
    limit,
    /** Whether a longer list may still be asked for. */
    canShowMore: limit < NETWORK_EVENT_LIMITS.maxEntries,
    set: (name: 'period' | 'category' | 'device', value: string) => {
      setLimit(NETWORK_EVENT_LIMITS.pageSize);
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (value) next.set(name, value);
          else next.delete(name);
          return next;
        },
        { replace: true },
      );
    },
    showMore: () =>
      setLimit((value) =>
        Math.min(value + NETWORK_EVENT_LIMITS.pageSize, NETWORK_EVENT_LIMITS.maxEntries),
      ),
  };
}
