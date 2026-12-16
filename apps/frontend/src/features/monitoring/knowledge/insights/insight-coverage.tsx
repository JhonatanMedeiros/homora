import type { Insights } from '@homora/contracts';
import { t } from '@/i18n/index';
import { KnowledgeLink, TEXT_LINK } from '../knowledge-link';
import { memoryPath } from '../paths';
import { Section } from '../section';

const share = ({ resolved, documented }: Insights['automatic']) =>
  resolved === 0
    ? t('knowledge.insights.noneResolved')
    : t('knowledge.insights.documented', {
        documented,
        resolved,
        percent: Math.round((documented / resolved) * 100),
      });

/** How many resolved incidents have a solution, with the records behind the figure. */
export function InsightCoverage({ data, filter }: { data: Insights; filter: string }) {
  return (
    <Section title={t('knowledge.insights.coverage')}>
      <dl className="grid gap-3 sm:grid-cols-2">
        {(['automatic', 'manual'] as const).map((origin) => (
          <div key={origin}>
            <dt className="text-xs text-muted-foreground">
              {t(`knowledge.insights.origin.${origin}`)}
            </dt>
            <dd className="text-sm">{share(data[origin])}</dd>
          </div>
        ))}
      </dl>
      <KnowledgeLink className={`self-start text-sm ${TEXT_LINK}`} to={`${memoryPath}?${filter}`}>
        {t('knowledge.insights.openRecords')}
      </KnowledgeLink>
    </Section>
  );
}
