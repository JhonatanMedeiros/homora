import type { Insights } from '@homora/contracts';
import { RUNBOOK_REVIEW_DAYS } from '@homora/shared';
import { formatShortDateTime, t } from '@/i18n/index';
import { KnowledgeLink, TEXT_LINK } from '../knowledge-link';
import { runbookPath } from '../paths';
import { Section } from '../section';

export function InsightStale({ items }: { items: Insights['staleRunbooks'] }) {
  return (
    <Section title={t('knowledge.insights.stale', { days: RUNBOOK_REVIEW_DAYS })}>
      {items.length === 0 && (
        <p className="text-sm text-muted-foreground">{t('knowledge.insights.noStale')}</p>
      )}
      <ul className="flex flex-col divide-y">
        {items.map((item) => (
          <li key={item.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
            <KnowledgeLink className={TEXT_LINK} to={runbookPath(item.id)}>
              {item.title}
            </KnowledgeLink>
            <span className="text-muted-foreground">
              {t('knowledge.insights.revised', { time: formatShortDateTime(item.revisedAt) })}
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
}
