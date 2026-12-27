/** The last measured speeds with the period's median, and when the last test ran. */
import { StatCard } from '@/components/stat-card';
import { formatMbps } from '@/lib/data-units';
import { formatAgo, formatDateTime, t } from '@/i18n';
import {
  formatMs,
  measured,
  median,
  MEDIAN_PAGES,
  type Metric,
  type PeriodTests,
  type SpeedtestResult,
} from './speedtest-period';

const FIGURES = [
  ['speedhistory.download', 'downloadBps', formatMbps],
  ['speedhistory.upload', 'uploadBps', formatMbps],
  ['speedhistory.ping', 'pingMs', formatMs],
] as const;

function medianText(tests: PeriodTests, metric: Metric, format: (value: number) => string) {
  if (tests.tooMany) return t('speedhistory.medianTooMany', { count: MEDIAN_PAGES * 25 });
  if (tests.failed) return t('speedhistory.medianFailed');
  if (!tests.complete) return t('speedhistory.medianLoading');
  const found = median(tests.results, metric);
  if (!found) return '';
  return t(found.count === 1 ? 'speedhistory.median_one' : 'speedhistory.median', {
    value: format(found.value),
    count: found.count,
  });
}

function LastTest({ latest }: { latest: SpeedtestResult }) {
  const state = latest.status === 'completed' ? '' : t(`speedhistory.state.${latest.status}`);
  return (
    <StatCard
      label={t('speedhistory.lastTest')}
      value={latest.at === null ? '—' : formatAgo(latest.at)}
    >
      {[latest.at === null ? t('speedhistory.notReported') : formatDateTime(latest.at), state]
        .filter(Boolean)
        .join(' · ')}
    </StatCard>
  );
}

export function SpeedtestFigures({ tests }: { tests: PeriodTests }) {
  const latest = tests.results[0]!;
  // The newest test may have failed or still be running: the speeds are of the last that finished.
  const done = tests.results.find((result) => result.status === 'completed');
  const from =
    done && done !== latest && done.at !== null
      ? t('speedhistory.fromTest', { time: formatDateTime(done.at) })
      : '';
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {FIGURES.map(([label, metric, format]) => {
        const value = done ? measured(done, metric) : null;
        return (
          <StatCard key={metric} label={t(label)} value={value === null ? '—' : format(value)}>
            {done
              ? [from, medianText(tests, metric, format)].filter(Boolean).join(' · ')
              : t('speedhistory.noCompleted')}
          </StatCard>
        );
      })}
      <LastTest latest={latest} />
    </div>
  );
}
