import { useMemo } from 'react';
import { services } from '@homora/contracts';
import { t } from '@/i18n';
import { useApiQuery } from '@/lib/server-state';

/** Resolve names locally in the authenticated UI; evidence remains unchanged. */
export function useMonitorNames(enabled: boolean) {
  const { data } = useApiQuery(services.list, undefined, { enabled });
  const names = useMemo(
    () =>
      new Map(
        (data ?? [])
          .filter((row) => Number.isSafeInteger(row.id) && row.id > 0 && row.name.trim())
          .map((row) => [String(row.id), row.name]),
      ),
    [data],
  );
  return (id: string) => names.get(id) ?? t('investigation.monitor', { id });
}
