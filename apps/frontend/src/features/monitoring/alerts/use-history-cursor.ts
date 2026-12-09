import { useState } from 'react';

export function useHistoryCursor() {
  const [cursors, setCursors] = useState<(number | undefined)[]>([undefined]);
  return {
    before: cursors.at(-1),
    hasPrevious: cursors.length > 1,
    previous: () => setCursors((value) => value.slice(0, -1)),
    next: (cursor: number) => setCursors((value) => [...value, cursor]),
  };
}
