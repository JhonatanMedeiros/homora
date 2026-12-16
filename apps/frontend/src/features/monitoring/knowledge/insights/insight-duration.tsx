import type { Insights } from '@homora/contracts';
import { t } from '@/i18n/index';
import { formatDuration } from '@/lib/failure-text';
import { Section } from '../section';

/** Two averages side by side with their sample sizes; a difference proves nothing by itself. */
export function InsightDuration({ duration }: { duration: Insights['duration'] }) {
  return (
    <Section title={t('knowledge.insights.duration')}>
      <p className="text-sm text-muted-foreground">{t('knowledge.insights.durationHint')}</p>
      <dl className="grid gap-3 sm:grid-cols-2">
        {(['withRun', 'withoutRun'] as const).map((group) => {
          const { count, meanMs } = duration[group];
          return (
            <div key={group}>
              <dt className="text-xs text-muted-foreground">{t(`knowledge.insights.${group}`)}</dt>
              <dd className="text-sm">
                {meanMs === null
                  ? t('knowledge.insights.noData')
                  : t('knowledge.insights.mean', { mean: formatDuration(meanMs), count })}
              </dd>
            </div>
          );
        })}
      </dl>
    </Section>
  );
}
