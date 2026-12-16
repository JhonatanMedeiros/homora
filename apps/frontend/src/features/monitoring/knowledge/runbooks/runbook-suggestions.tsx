import { runbooks, type RunbookSuggestion } from '@homora/contracts';
import { Badge } from '@homora/ui/badge';
import { t } from '@/i18n/index';
import { useApiQuery } from '@/lib/server-state';
import { KnowledgeLink, TEXT_LINK } from '../knowledge-link';
import { runbookPath } from '../paths';
import { QueryState } from '../query-state';
import { StartChecklist } from '../runs/index';

function Suggestion({ item, incidentId }: { item: RunbookSuggestion; incidentId: number }) {
  const { runbook, reasons } = item;
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2">
      <div className="flex min-w-0 flex-col gap-1">
        <KnowledgeLink to={runbookPath(runbook.id)} className={`text-sm ${TEXT_LINK}`}>
          {runbook.title}
        </KnowledgeLink>
        <div className="flex flex-wrap gap-1">
          {reasons.map((reason) => (
            <Badge key={reason} variant="outline">
              {t(`knowledge.suggestion.${reason}`)}
            </Badge>
          ))}
        </div>
      </div>
      <StartChecklist runbookId={runbook.id} incidentId={incidentId} title={runbook.title} />
    </li>
  );
}

/** Runbooks worth a look for this incident and why; the choice stays with the person. */
export function RunbookSuggestions({ incidentId }: { incidentId: number }) {
  const query = useApiQuery(runbooks.suggestions, { params: { incidentId } });
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">{t('knowledge.suggestion.title')}</h3>
      <p className="text-sm text-muted-foreground">{t('knowledge.suggestion.hint')}</p>
      <QueryState query={query} />
      {query.data?.items.length === 0 && (
        <p className="text-sm text-muted-foreground">{t('knowledge.suggestion.empty')}</p>
      )}
      <ul className="flex flex-col divide-y">
        {query.data?.items.map((item) => (
          <Suggestion key={item.runbook.id} item={item} incidentId={incidentId} />
        ))}
      </ul>
    </div>
  );
}
