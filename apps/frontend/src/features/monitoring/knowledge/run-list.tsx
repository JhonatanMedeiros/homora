import { knowledgeRuns, type RunQuery, type RunSummary } from '@homora/contracts';
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { formatShortDateTime, t } from '@/i18n';
import { useApiQuery } from '@/lib/server-state';
import { KnowledgeLink } from './knowledge-link';
import { authorName } from './labels';
import { runPath } from './paths';
import { QueryState } from './query-state';

export function RunState({ run }: { run: Pick<RunSummary, 'result'> }) {
  return (
    <Badge variant={run.result === null ? 'default' : 'secondary'}>
      {run.result === null
        ? t('knowledge.run.inProgress')
        : t(`knowledge.run.result.${run.result}`)}
    </Badge>
  );
}

function RunItem({ run }: { run: RunSummary }) {
  const open = run.endedAt === null;
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2">
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium break-words">{run.title}</span>
          <RunState run={run} />
        </div>
        <span className="text-xs text-muted-foreground">
          {t('knowledge.run.line', {
            revision: run.revision,
            done: run.doneCount,
            total: run.stepCount,
            author: authorName(run.startedBy),
            time: formatShortDateTime(run.startedAt),
          })}
        </span>
      </div>
      <Button asChild variant="outline" size="sm">
        <KnowledgeLink
          to={runPath(run.id)}
          aria-label={t(open ? 'knowledge.run.resumeFor' : 'knowledge.run.openFor', {
            title: run.title,
            time: formatShortDateTime(run.startedAt),
          })}
        >
          {open ? t('knowledge.run.resume') : t('knowledge.open')}
        </KnowledgeLink>
      </Button>
    </li>
  );
}

/** The runs of a runbook or of an incident, newest first. */
export function RunList({ filter }: { filter: Pick<RunQuery, 'runbookId' | 'incidentId'> }) {
  const query = useApiQuery(knowledgeRuns.list, { query: filter });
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
    </>
  );
}
