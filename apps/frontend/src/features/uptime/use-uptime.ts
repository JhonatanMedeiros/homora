import { useState } from 'react';
import type { UptimeRange, UptimeSummary } from '@homora/shared';
import { objectOf, readJson } from '@/lib/response';
import { usePolling } from '@/hooks/use-polling';

/** Uptime of every service for one period, in a single request (cards never fetch one by one). */
export function useUptime(range: UptimeRange) {
  const [loaded, setLoaded] = useState<{
    range: UptimeRange;
    data: Record<number, UptimeSummary>;
  }>();
  usePolling(
    async (signal) => {
      try {
        const response = await fetch(`/api/services/uptime?range=${range}`, { signal });
        if (!response.ok) throw new Error();
        const data = await readJson(response, objectOf<Record<number, UptimeSummary>>());
        if (signal.aborted) return;
        // Keep only well-formed summaries; anything else just means "no history to show".
        const valid: Record<number, UptimeSummary> = {};
        for (const [id, entry] of Object.entries(data))
          if (entry && Array.isArray(entry.buckets) && entry.range === range)
            valid[Number(id)] = entry;
        setLoaded({ range, data: valid });
      } catch {
        // History is auxiliary: without it the cards simply show no percentage.
      }
    },
    60_000,
    { resetKey: range },
  );
  // Data of another period is never shown under the selected one.
  return loaded?.range === range ? loaded.data : {};
}
