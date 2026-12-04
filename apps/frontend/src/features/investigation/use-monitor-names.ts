import { useEffect, useState } from 'react';
import { services } from '@homora/contracts';
import { t } from '@/i18n';
import { api } from '@/lib/api-client';

/** Resolve names locally in the authenticated UI; evidence remains unchanged. */
export function useMonitorNames(enabled: boolean) {
  const [names, setNames] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    void api
      .request(services.list, { signal: controller.signal })
      .then((value) =>
        Object.fromEntries(
          value.flatMap((row) => {
            return typeof row.id === 'number' &&
              Number.isSafeInteger(row.id) &&
              row.id > 0 &&
              typeof row.name === 'string' &&
              row.name.trim()
              ? [[String(row.id), row.name]]
              : [];
          }),
        ),
      )
      .then((result) => {
        if (!controller.signal.aborted) setNames(result);
      })
      .catch(() => {
        if (!controller.signal.aborted) setNames({});
      });
    return () => controller.abort();
  }, [enabled]);
  return (id: string) => names[id] ?? t('investigation.monitor', { id });
}
