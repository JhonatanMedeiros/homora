import { EmptyNote } from '@/components/empty-note';
import { t } from '@/i18n';
import { MemoryFilterFields } from './memory-filters';
import { Pager } from './pager';
import { QueryState } from './query-state';
import { ResolutionList } from './resolution-list';
import { UndocumentedIncidents } from './undocumented-incidents';
import { useMemorySearch, type MemoryFilters } from './use-memory-search';

const NO_FILTERS: MemoryFilters = {};

/** Every recorded solution, searchable, and the incidents still to be written down. */
export function MemoryView({ initial = NO_FILTERS }: { initial?: MemoryFilters }) {
  const search = useMemorySearch(initial);
  const data = search.query.data;
  return (
    <>
      <MemoryFilterFields filters={search.filters} onChange={search.change} />
      <QueryState query={search.query} />
      {data?.resolutions.length === 0 && (
        <EmptyNote>
          {search.filtered ? t('knowledge.memory.noMatch') : t('knowledge.memory.empty')}
        </EmptyNote>
      )}
      {data && data.resolutions.length > 0 && <ResolutionList resolutions={data.resolutions} />}
      <Pager
        paged={search.paged}
        more={Boolean(data?.nextCursor)}
        onNext={search.next}
        onPrevious={search.previous}
      />
      <UndocumentedIncidents />
    </>
  );
}
