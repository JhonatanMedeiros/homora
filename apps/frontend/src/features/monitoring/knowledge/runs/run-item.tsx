import type { RunSummary } from '@homora/contracts';
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { formatShortDateTime, t } from '@/i18n/index';
import { KnowledgeLink } from '../knowledge-link';
import { authorName } from '../labels';
import { runPath } from '../paths';

export function RunState({ run }: { run: Pick<RunSummary, 'result'> }) {
  return (
    <Badge variant={run.result === null ? 'default' : 'secondary'}>
      {run.result === null
        ? t('knowledge.run.inProgress')
        : t(`knowledge.run.result.${run.result}`)}
    </Badge>
  );
}

export function RunItem({ run }: { run: RunSummary }) {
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
