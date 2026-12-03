import { useState } from 'react';
import type { StatusOverview } from '@homora/shared';
import { objectOf, readJson } from '@/lib/response';
import { usePolling } from './use-polling';

/**
 * Banner numbers (incidents, recovery time, availability target), the open incident of each service
 * and the alert settings. Auxiliary like the uptime: when it cannot be loaded the dashboard simply
 * shows less. Refreshed every minute and whenever `version` changes (after a service is saved).
 */
export function useStatusOverview(version = 0) {
  const [overview, setOverview] = useState<StatusOverview>();
  usePolling(
    async (signal) => {
      try {
        const response = await fetch('/api/status-overview', { signal });
        if (!response.ok) throw new Error();
        const data = await readJson(response, objectOf<StatusOverview>({ incidents7d: 'number' }));
        if (!signal.aborted && data && typeof data.incidents7d === 'number') setOverview(data);
      } catch {
        /* Auxiliary: when it cannot be loaded the dashboard simply shows less. */
      }
    },
    60_000,
    { resetKey: version },
  );
  return overview;
}
