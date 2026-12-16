import type { Runbook } from '@homora/contracts';
import { Badge } from '@homora/ui/badge';
import { PageHeader } from '@/components/page-header';
import { formatShortDateTime, t } from '@/i18n/index';
import { authorName } from '../labels';

export function RunbookHeader({ runbook }: { runbook: Runbook }) {
  return (
    <div className="flex flex-col gap-2">
      <PageHeader title={runbook.title} description={runbook.purpose || undefined} />
      <div className="flex flex-wrap items-center gap-2">
        {runbook.archivedAt !== null && (
          <Badge variant="outline">{t('knowledge.runbook.archived')}</Badge>
        )}
        <Badge variant="secondary">
          {t('knowledge.runbook.revision', { revision: runbook.revision })}
        </Badge>
        {runbook.monitors.map((monitor) => (
          <Badge key={monitor.id} variant="outline">
            {monitor.name}
          </Badge>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        {t('knowledge.byline', {
          author: authorName(runbook.author),
          time: formatShortDateTime(runbook.updatedAt),
        })}
      </p>
    </div>
  );
}
