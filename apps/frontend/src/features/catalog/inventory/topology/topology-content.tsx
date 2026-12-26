/** One answer of the API: the diagram or the list, or what stands in for them. */
import type { Topology } from '@homora/contracts';
import { t } from '@/i18n';
import { EmptyView } from './empty-view';
import { EndedLinks, TopologyList } from './topology-list';
import { TopologyMap } from './topology-map';
import { TopologyNotes } from './topology-notes';
import { searchTopology } from './topology-search';
import type { TopologyFilters } from './use-topology-filters';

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
          {filters.display === 'list' ? (
            <TopologyList data={shown} />
          ) : (
            <TopologyMap
              data={shown}
              searching={filters.search.trim() !== ''}
              // A search may leave the link out of what is shown; it is recorded all the same.
              entered={data.links.some((link) => link.kind === 'internet')}
            />
          )}
        </>
      )}
      <EndedLinks ended={data.ended} />
    </>
  );
}
