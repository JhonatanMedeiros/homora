import { knowledge } from '@homora/contracts';
import { EmptyNote } from '@/components/empty-note';
import { t } from '@/i18n/index';
import { useApiQuery } from '@/lib/server-state';
import { MemoryFilterFields, type MemoryFilters } from './memory-filters';
import { Pager } from '../pager';
import { QueryState } from '../query-state';
import { ResolutionList } from '../resolutions/index';
import { UndocumentedIncidents } from './undocumented-incidents';
import { useCursorPages } from '../use-cursor-pages';

const NO_FILTERS: MemoryFilters = {};

/** Every recorded solution, searchable, and the incidents still to be written down. */
export function MemoryView({ initial = NO_FILTERS }: { initial?: MemoryFilters }) {
  const pages = useCursorPages(initial);
  const query = useApiQuery(knowledge.resolutions, {
    query: { ...pages.filters, cursor: pages.cursor },
  });
  const data = query.data;
  return (
    <>
      <MemoryFilterFields filters={pages.filters} onChange={pages.change} />
      <QueryState query={query} />
      {data?.resolutions.length === 0 && (
        <EmptyNote>
          {pages.filtered ? t('knowledge.memory.noMatch') : t('knowledge.memory.empty')}
        </EmptyNote>
      )}
      {data && data.resolutions.length > 0 && (
        <ResolutionList resolutions={data.resolutions} allowGroupToggle />
      )}
      <Pager
        paged={pages.paged}
        more={Boolean(data?.nextCursor)}
        onNext={() => pages.next(data?.nextCursor)}
        onPrevious={pages.previous}
      />
      <UndocumentedIncidents />
    </>
  );
}
