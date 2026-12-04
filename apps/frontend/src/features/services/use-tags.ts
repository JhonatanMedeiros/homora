import { useCallback, useMemo } from 'react';
import { services } from '@homora/contracts';
import { invalidate, useApiQuery } from '@/lib/server-state';

/** Tags of every service. Auxiliary: when they cannot be loaded the dashboard just shows none. */
export function useTags() {
  const { data } = useApiQuery(services.tags);
  const tags = useMemo<Record<number, string[]>>(() => data?.tags ?? {}, [data]);
  const reload = useCallback(() => void invalidate(services.tags), []);
  return { tags, reload };
}
