import { useBrowseState } from '@/features/workspace/use-browse-state';
import { useViewPreferences } from '@/hooks/use-view-preferences';
import { HealthPill } from '@/features/workspace/health-pill';
import { useHomeArea } from '@/features/workspace/use-home-area';
import type { useServices } from '@/features/catalog/use-services';

/**
 * The health pill on the pages outside the Home views, which bring their own: the top bar says how
 * things are wherever the person is.
 */
export function ShellHealth({
  data,
  navigate,
}: {
  data: ReturnType<typeof useServices>;
  navigate: (path: string) => void;
}) {
  const { uptimeRange } = useViewPreferences();
  // No filters apply here, so the counts cover everything.
  const browse = useBrowseState(data.activePageId);
  const { sources, model, health, actions } = useHomeArea(data, browse, uptimeRange);
  return (
    <HealthPill
      data={data}
      sources={sources}
      health={health}
      impacts={model.impacts}
      hostPaths={model.hostPaths}
      range={uptimeRange}
      onService={(id) => navigate(`/services/${id}`)}
      onProbes={() => navigate('/manage/probes')}
      onConnections={() => navigate('/manage/integrations')}
      onAcknowledge={(members, minutes) => void actions.acknowledge(members, minutes)}
    />
  );
}
