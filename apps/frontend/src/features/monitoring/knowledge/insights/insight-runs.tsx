import type { Insights } from '@homora/contracts';
import { RUN_RESULTS } from '@homora/shared';
import { t } from '@/i18n/index';
import { KnowledgeLink, TEXT_LINK } from '../knowledge-link';
import { activityPath, runbookPath } from '../paths';
import { Section } from '../section';

const outcomeLine = (outcomes: Insights['runs']['outcomes']) =>
  RUN_RESULTS.map(
    (result) => `${t(`knowledge.run.result.${result}`)}: ${String(outcomes[result])}`,
  ).join(' · ');

export function InsightRuns({ data }: { data: Insights }) {
  return (
    <Section title={t('knowledge.insights.runs')}>
      <p className="text-sm">
        {t('knowledge.insights.runTotals', { total: data.runs.total, active: data.runs.active })}{' '}
        {outcomeLine(data.runs.outcomes)}
      </p>
      <ul className="flex flex-col divide-y">
        {data.runbookUsage.map((item) => (
          <li key={item.runbookId} className="flex flex-col gap-1 py-2 text-sm">
            <KnowledgeLink className={`self-start ${TEXT_LINK}`} to={runbookPath(item.runbookId)}>
              {item.title}
            </KnowledgeLink>
            <span className="text-muted-foreground">
              {t('knowledge.insights.runCount', { count: item.runs })} {outcomeLine(item.outcomes)}
            </span>
          </li>
        ))}
      </ul>
      <KnowledgeLink className={`self-start text-sm ${TEXT_LINK}`} to={activityPath}>
        {t('knowledge.insights.openRuns')}
      </KnowledgeLink>
    </Section>
  );
}
