import type { RunbookSummary } from '@homora/contracts';
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n/index';
import { KnowledgeLink } from '../knowledge-link';
import { runbookPath } from '../paths';

function RunbookItem({ runbook }: { runbook: RunbookSummary }) {
  return (
    <li className="flex flex-wrap items-start justify-between gap-2 rounded-xl border bg-card p-4">
      <div className="flex min-w-0 flex-1 basis-60 flex-col gap-1">
        <span className="font-medium break-words">{runbook.title}</span>
        {runbook.purpose && (
          <p className="line-clamp-2 text-sm text-muted-foreground">{runbook.purpose}</p>
        )}
        <div className="flex flex-wrap gap-1">
          <Badge variant="secondary">
            {t('knowledge.runbook.stepCount', { count: runbook.stepCount })}
          </Badge>
          {runbook.monitors.map((monitor) => (
            <Badge key={monitor.id} variant="outline">
              {monitor.name}
            </Badge>
          ))}
        </div>
      </div>
      <Button asChild variant="outline" size="sm">
        <KnowledgeLink
          to={runbookPath(runbook.id)}
          aria-label={t('knowledge.runbook.openFor', { title: runbook.title })}
        >
          {t('knowledge.open')}
        </KnowledgeLink>
      </Button>
    </li>
  );
}

export function RunbookList({ items }: { items: RunbookSummary[] }) {
  return (
    <ul aria-label={t('knowledge.library.list')} className="flex flex-col gap-3">
      {items.map((runbook) => (
        <RunbookItem key={runbook.id} runbook={runbook} />
      ))}
    </ul>
  );
}
