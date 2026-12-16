import type { Insights } from '@homora/contracts';
import { InsightCoverage } from './insight-coverage';
import { InsightDuration } from './insight-duration';
import { InsightRecurring } from './insight-recurring';
import { InsightRuns } from './insight-runs';
import { InsightStale } from './insight-stale';

export function InsightFigures({ data, monitorId }: { data: Insights; monitorId?: number }) {
  const filter = new URLSearchParams({ days: String(data.days) });
  if (monitorId !== undefined) filter.set('monitorId', String(monitorId));
  return (
    <>
      <InsightCoverage data={data} filter={filter.toString()} />
      <InsightRecurring items={data.recurring} />
      <InsightRuns data={data} />
      <InsightDuration duration={data.duration} />
      <InsightStale items={data.staleRunbooks} />
    </>
  );
}
