import { useCallback, useState } from 'react';
import type { Maintenance } from '@homora/shared';

export type { Maintenance };
import { maintenance } from '@homora/contracts';
import { t } from '@/i18n/index';
import { api, explained } from '@/lib/api-client';
import { usePolling } from '@/hooks/use-polling';

/**
 * Maintenance windows that are open now or still ahead. Auxiliary like the uptime: when they
 * cannot be loaded the other views simply show no maintenance, and the Maintenance view says so. Reloaded every minute (windows open
 * and close on their own) and on demand after one is scheduled or cancelled.
 */
export function useMaintenance() {
  const [windows, setWindows] = useState<Maintenance[]>([]);
  const [version, setVersion] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  usePolling(
    async (signal) => {
      try {
        const data = await api.request(maintenance.list, { signal });
        if (signal.aborted) return;
        if (Array.isArray(data?.windows)) setWindows(data.windows);
        setLoaded(true);
        setFailed(false);
      } catch {
        if (!signal.aborted) setFailed(true);
      }
    },
    60_000,
    { resetKey: version },
  );
  const reload = useCallback(() => setVersion((value) => value + 1), []);
  return { windows, loaded, failed, reload };
}

/** The window each service is in at `now`. */
export function activeWindows(windows: Maintenance[], now: number): Record<number, Maintenance> {
  const result: Record<number, Maintenance> = {};
  for (const item of windows)
    if (item.startsAt <= now && item.endsAt > now) result[item.serviceId] = item;
  return result;
}

/** Cancels a window; a failure rejects with the message to show. */
export const cancelMaintenance = (id: number) =>
  explained(api.request(maintenance.remove, { params: { id } }), t('maint.cancelError'));
