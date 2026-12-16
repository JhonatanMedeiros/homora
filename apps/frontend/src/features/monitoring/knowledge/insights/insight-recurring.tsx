import type { Insights } from '@homora/contracts';
import { t } from '@/i18n/index';
import { reasonText } from '@/lib/failure-text';
import { KnowledgeLink, TEXT_LINK } from '../knowledge-link';
import { incidentPath } from '../paths';
import { Section } from '../section';

export function InsightRecurring({ items }: { items: Insights['recurring'] }) {
  return (
    <Section title={t('knowledge.insights.recurring')}>
      {items.length === 0 && (
        <p className="text-sm text-muted-foreground">{t('knowledge.insights.noRecurring')}</p>
      )}
      <ul className="flex flex-col divide-y">
        {items.map((item) => (
          <li
            key={`${String(item.monitorId)} ${item.reason} ${String(item.httpStatus)}`}
            className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
          >
            <span className="min-w-0 break-words">
              {t('knowledge.insights.recurringLine', {
                name: item.monitorName,
                failure: reasonText(item.reason, item.httpStatus),
                count: item.count,
                documented: item.documented,
              })}
            </span>
            <KnowledgeLink
              className={TEXT_LINK}
              to={incidentPath(item.latestIncidentId)}
              aria-label={t('knowledge.insights.latestFor', { name: item.monitorName })}
            >
              {t('knowledge.insights.latest')}
            </KnowledgeLink>
          </li>
        ))}
      </ul>
    </Section>
  );
}
