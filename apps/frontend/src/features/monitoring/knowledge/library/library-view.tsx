import { runbooks } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';
import { LibraryFilterFields, type LibraryFilters } from './library-filters';
import { LibraryResults } from './library-results';
import { Pager } from '../pager';
import { QueryState } from '../query-state';
import { useCursorPages } from '../use-cursor-pages';

const NO_FILTERS: LibraryFilters = {};

/** Every procedure, searchable, with the archived ones one choice away. */
export function LibraryView() {
  const pages = useCursorPages<LibraryFilters>(NO_FILTERS);
  const query = useApiQuery(runbooks.list, { query: { ...pages.filters, cursor: pages.cursor } });
  const emptyUnfiltered =
    !pages.filtered && query.data !== undefined && query.data.runbooks.length === 0;
  return (
    <>
      {!emptyUnfiltered && <LibraryFilterFields filters={pages.filters} onChange={pages.change} />}
      <QueryState query={query} />
      <LibraryResults items={query.data?.runbooks} filtered={pages.filtered} />
      <Pager
        paged={pages.paged}
        more={Boolean(query.data?.nextCursor)}
        onNext={() => pages.next(query.data?.nextCursor)}
        onPrevious={pages.previous}
      />
    </>
  );
}
