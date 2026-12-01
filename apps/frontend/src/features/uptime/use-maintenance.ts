import { useCallback, useEffect, useState } from 'react';
import type { Maintenance, MaintenanceOverview } from '@homora/shared';
import { objectOf, readJson } from '@/lib/response';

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
  useEffect(() => {
    let active = true;
    const load = () =>
      fetch('/api/maintenance')
        .then((response) => {
          if (!response.ok) throw new Error();
          return readJson(response, objectOf<MaintenanceOverview>());
        })
        .then((data) => {
          if (!active) return;
          if (Array.isArray(data?.windows)) setWindows(data.windows);
          setLoaded(true);
          setFailed(false);
        })
        .catch(() => {
          if (active) setFailed(true);
        });
    void load();
    const timer = window.setInterval(() => void load(), 60_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [version]);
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
