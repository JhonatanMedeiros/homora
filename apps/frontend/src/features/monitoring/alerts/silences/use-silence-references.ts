import { groups, probes, services } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';

export function useSilenceReferences() {
  const cards = useApiQuery(services.list);
  const probeList = useApiQuery(probes.list);
  const groupList = useApiQuery(groups.list);
  return {
    ready: !!cards.data && !!probeList.data && !!groupList.data,
    failed: cards.isError || probeList.isError || groupList.isError,
    retry: () => {
      void cards.refetch();
      void probeList.refetch();
      void groupList.refetch();
    },
    monitors: [...(cards.data ?? []), ...(probeList.data ?? [])].map(({ id, name }) => ({
      id,
      name,
    })),
    groups: (groupList.data ?? []).map(({ id, name }) => ({ id, name })),
  };
}
