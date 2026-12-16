import { knowledgeRuns, type RunQuery } from '@homora/contracts';
import { t } from '@/i18n/index';
import { useApiQuery } from '@/lib/server-state';
import { Pager } from '../pager';
import { QueryState } from '../query-state';
import { RunItem } from './run-item';
import { useCursorPages } from '../use-cursor-pages';

const NO_FILTERS = {};

/** The runs of a runbook or of an incident, newest first. */
export function RunList({ filter }: { filter: Pick<RunQuery, 'runbookId' | 'incidentId'> }) {
  const pages = useCursorPages(NO_FILTERS);
  const query = useApiQuery(knowledgeRuns.list, { query: { ...filter, cursor: pages.cursor } });
  return (
    <>
      <QueryState query={query} />
      {query.data?.runs.length === 0 && (
        <p className="text-sm text-muted-foreground">{t('knowledge.run.none')}</p>
      )}
      <ul className="flex flex-col divide-y">
        {query.data?.runs.map((run) => (
          <RunItem key={run.id} run={run} />
        ))}
      </ul>
      <Pager
        paged={pages.paged}
        more={Boolean(query.data?.nextCursor)}
        onNext={() => pages.next(query.data?.nextCursor)}
        onPrevious={pages.previous}
      />
    </>
  );
}
