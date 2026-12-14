import { knowledge } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';

/** The incidents of a monitor that already have a solution. */
export function useDocumentedIncidents(monitorId: number): ReadonlySet<number> {
  const { data } = useApiQuery(knowledge.documented, { query: { monitorId } });
  return new Set(data?.incidentIds);
}
