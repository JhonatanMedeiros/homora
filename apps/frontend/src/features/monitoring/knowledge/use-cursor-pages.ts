import { useState } from 'react';

/** Filters and the cursors walked through them; a new filter starts again at the newest. */
export function useCursorPages<Filters extends object>(initial: Filters) {
  const [filters, setFilters] = useState(initial);
  const [cursors, setCursors] = useState<string[]>([]);
  return {
    filters,
    filtered: Object.values(filters).some((value) => value !== undefined && value !== ''),
    cursor: cursors.at(-1),
    paged: cursors.length > 0,
    change(part: Partial<Filters>) {
      setFilters((now) => ({ ...now, ...part }));
      setCursors([]);
    },
    next(cursor: string | null | undefined) {
      if (cursor) setCursors((now) => [...now, cursor]);
    },
    previous: () => setCursors((now) => now.slice(0, -1)),
  };
}
