/** The topology tab: which view, how to show it, and what a person may add to it. */
import { networkTopologyRoutes, type Topology } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { Loaded } from '../section';
import { AddDependency, AddInternetLink, AddPhysicalLink, AddSegmentLink } from './add-link';
import { TopologyContent } from './topology-content';
import { TopologyControls } from './topology-controls';
import { useTopologyFilters } from './use-topology-filters';
import { HEADING_ID } from './use-focus-heading';

function Actions({ data, onOpenMap }: { data: Topology; onOpenMap: () => void }) {
  if (data.view === 'physical')
    return (
      <>
        <AddPhysicalLink />
        <AddInternetLink data={data} />
      </>
    );
  if (data.view === 'logical') return <AddSegmentLink data={data} />;
  return (
    <>
      <AddDependency data={data} />
      <Button type="button" variant="outline" className="pointer-coarse:h-11" onClick={onOpenMap}>
        {t('topo.openMap')}
      </Button>
    </>
  );
}

export function TopologyView({ onOpenMap }: { onOpenMap: () => void }) {
  const filters = useTopologyFilters();
  const query = useApiQuery(
    networkTopologyRoutes.get,
    { query: { view: filters.view } },
    { refetchInterval: 30_000 },
  );
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 id={HEADING_ID} tabIndex={-1} className="text-xl">
            {t('topo.title')}
          </h2>
          <p className="text-sm text-muted-foreground">{t('topo.hint')}</p>
        </div>
        {query.data ? (
          <div className="flex flex-wrap gap-2">
            <Actions data={query.data} onOpenMap={onOpenMap} />
          </div>
        ) : null}
      </div>
      <TopologyControls filters={filters} />
      {query.data && query.isError ? (
        <p role="alert" className="text-sm">
          {t('topo.outdated')}
        </p>
      ) : null}
      <Loaded query={query} failure={t('topo.loadError')}>
        {(data) => <TopologyContent data={data} filters={filters} />}
      </Loaded>
    </div>
  );
}
