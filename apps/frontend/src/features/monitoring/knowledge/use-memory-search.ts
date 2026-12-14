import { useState } from 'react';
import { knowledge, type ResolutionQuery } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';

export type MemoryFilters = Pick<
  ResolutionQuery,
  'q' | 'monitorId' | 'monitorUid' | 'cause' | 'days'
>;

/** The filtered list and its cursors; changing a filter starts again at the newest. */
export function useMemorySearch(initial: MemoryFilters) {
  const [filters, setFilters] = useState(initial);
  const [cursors, setCursors] = useState<string[]>([]);
  const query = useApiQuery(knowledge.resolutions, {
    query: { ...filters, cursor: cursors.at(-1) },
  });
  return {
    filters,
    filtered: Object.values(filters).some((value) => value !== undefined && value !== ''),
    query,
    paged: cursors.length > 0,
    change(part: MemoryFilters) {
      setFilters((now) => ({ ...now, ...part }));
      setCursors([]);
    },
    next: () => {
      const cursor = query.data?.nextCursor;
      if (cursor) setCursors((now) => [...now, cursor]);
    },
    previous: () => setCursors((now) => now.slice(0, -1)),
  };
}
