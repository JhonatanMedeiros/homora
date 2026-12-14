import { useState } from 'react';
import { runbooks } from '@homora/contracts';
import { KNOWLEDGE_LIMITS } from '@homora/shared';
import { Field, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { t } from '@/i18n';
import { useApiQuery } from '@/lib/server-state';
import { KnowledgeLink } from './knowledge-link';
import { runbookPath } from './paths';
import { StartChecklist } from './start-checklist';

/**
 * Any active runbook can be chosen by hand. The suggested ones are offered above already, so they
 * are listed here only when searched for.
 */
export function RunbookPicker({ incidentId }: { incidentId: number }) {
  const [q, setQ] = useState('');
  const { data } = useApiQuery(runbooks.list, { query: { q: q || undefined } });
  const suggested = useApiQuery(runbooks.suggestions, { params: { incidentId } }).data?.items;
  const offered = new Set(q ? [] : suggested?.map((item) => item.runbook.id));
  const items = data?.runbooks.filter((runbook) => !offered.has(runbook.id)).slice(0, 5) ?? [];
  return (
    <div className="flex flex-col gap-2">
      <Field>
        <FieldLabel htmlFor="pick-runbook">{t('knowledge.run.pick')}</FieldLabel>
        <Input
          id="pick-runbook"
          type="search"
          maxLength={KNOWLEDGE_LIMITS.search}
          value={q}
          onChange={(event) => setQ(event.target.value)}
        />
      </Field>
      <ul className="flex flex-col divide-y">
        {items.map((runbook) => (
          <li key={runbook.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <KnowledgeLink
              to={runbookPath(runbook.id)}
              className="min-w-0 text-sm break-words underline"
            >
              {runbook.title}
            </KnowledgeLink>
            <StartChecklist runbookId={runbook.id} incidentId={incidentId} title={runbook.title} />
          </li>
        ))}
      </ul>
    </div>
  );
}
