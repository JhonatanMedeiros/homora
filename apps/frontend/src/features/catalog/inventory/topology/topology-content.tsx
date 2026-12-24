/** One answer of the API: the diagram or the list, or what stands in for them. */
import type { Topology } from '@homora/contracts';
import { TOPOLOGY_LIMITS } from '@homora/shared';
import { t } from '@/i18n';
import { TopologyDiagram } from './topology-diagram';
import { EmptyView } from './empty-view';
import { EndedLinks, TopologyList } from './topology-list';
import { TopologyNotes } from './topology-notes';
import { searchTopology } from './topology-search';
import type { TopologyFilters } from './use-topology-filters';

function Graph({ data, display }: { data: Topology; display: TopologyFilters['display'] }) {
  if (display === 'list') return <TopologyList data={data} />;
  if (data.nodes.length > TOPOLOGY_LIMITS.drawnNodes)
    return (
      <>
        <p role="status" className="text-sm">
          {t('topo.tooLarge', { count: data.nodes.length })}
        </p>
        <TopologyList data={data} />
      </>
    );
  return <TopologyDiagram data={data} />;
}

export function TopologyContent({ data, filters }: { data: Topology; filters: TopologyFilters }) {
  const shown = searchTopology(data, filters.search);
  return (
    <>
      <TopologyNotes data={data} />
      {data.nodes.length === 0 ? (
        <EmptyView view={data.view} />
      ) : shown.nodes.length === 0 ? (
        <p role="status">{t('topo.noMatch')}</p>
      ) : (
        <>
          {data.links.length === 0 ? <p className="text-sm">{t('topo.unjoined')}</p> : null}
          <Graph data={shown} display={filters.display} />
        </>
      )}
      <EndedLinks ended={data.ended} />
    </>
  );
}
