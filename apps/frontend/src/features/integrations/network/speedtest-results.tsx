/** Speed and latency of the tests drawn apart, then listed, the newest few first. */
import { Button } from '@homora/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@homora/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@homora/ui/table';
import { SeriesChart, type Series } from '@/components/series-chart';
import { formatMbps } from '@/lib/data-units';
import { formatDateTime, t } from '@/i18n';
import { formatMs, measured, type Metric, type SpeedtestResult } from './speedtest-period';

const RECENT = 5;

const shown = (value: number | null, format: (value: number) => string) =>
  value === null ? t('speedhistory.notReported') : format(value);

function Chart({ title, ...props }: { title: string } & Parameters<typeof SeriesChart>[0]) {
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle role="heading" aria-level={3}>
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <SeriesChart {...props} />
      </CardContent>
    </Card>
  );
}

export function SpeedtestCharts({
  results,
  name,
}: {
  results: readonly SpeedtestResult[];
  name: string;
}) {
  const timed = results
    .filter((result): result is SpeedtestResult & { at: number } => result.at !== null)
    .sort((a, b) => a.at - b.at);
  if (timed.length === 0) return null;
  const times = timed.map((result) => result.at);
  const axis = {
    times,
    from: times[0]!,
    to: times.at(-1)!,
    formatTime: formatDateTime,
    missing: t('speedhistory.notReported'),
  };
  const series = (metric: Metric, label: string, tone: Series['tone']) => ({
    name: label,
    tone,
    values: timed.map((result) => measured(result, metric)),
  });
  const jitter = series('jitterMs', t('speedhistory.jitter'), 'muted');
  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <Chart
        title={t('speedhistory.speed')}
        {...axis}
        label={t('speedhistory.speedChart', { name })}
        series={[
          series('downloadBps', t('speedhistory.download'), 'accent'),
          series('uploadBps', t('speedhistory.upload'), 'info'),
        ]}
        format={formatMbps}
      />
      <Chart
        title={t('speedhistory.latency')}
        {...axis}
        label={t('speedhistory.latencyChart', { name })}
        series={[
          series('pingMs', t('speedhistory.ping'), 'ink'),
          // Not every version of the service reports it.
          ...(jitter.values.some((value) => value !== null) ? [jitter] : []),
        ]}
        format={formatMs}
      />
    </div>
  );
}

/** Columns a narrow screen drops; a test that did not complete then says so under its time. */
const WIDE = 'hidden md:table-cell';

function Row({ result }: { result: SpeedtestResult }) {
  const state = t(`speedhistory.state.${result.status}`);
  const value = (metric: Metric, format: (value: number) => string) =>
    shown(measured(result, metric), format);
  return (
    <TableRow>
      <TableCell className="whitespace-normal">
        {shown(result.at, formatDateTime)}
        {result.status === 'completed' ? null : (
          <span className="block text-xs text-muted-foreground md:hidden">{state}</span>
        )}
      </TableCell>
      <TableCell className={WIDE}>{state}</TableCell>
      <TableCell>{value('downloadBps', formatMbps)}</TableCell>
      <TableCell>{value('uploadBps', formatMbps)}</TableCell>
      <TableCell>{value('pingMs', formatMs)}</TableCell>
      <TableCell className={WIDE}>{value('jitterMs', formatMs)}</TableCell>
    </TableRow>
  );
}

export function SpeedtestList({
  results,
  name,
  expanded,
  onExpand,
}: {
  results: readonly SpeedtestResult[];
  name: string;
  expanded: boolean;
  onExpand: (expanded: boolean) => void;
}) {
  return (
    <>
      {/* Four columns have to fit a 360 px phone without scrolling the last one out of sight. */}
      <Table
        aria-label={t('speedhistory.listNamed', { name })}
        className="max-md:text-xs max-md:[&_td]:px-1 max-md:[&_th]:px-1"
      >
        <TableHeader>
          <TableRow>
            <TableHead>{t('speedhistory.time')}</TableHead>
            <TableHead className={WIDE}>{t('speedhistory.status')}</TableHead>
            <TableHead>{t('speedhistory.download')}</TableHead>
            <TableHead>{t('speedhistory.upload')}</TableHead>
            <TableHead>{t('speedhistory.ping')}</TableHead>
            <TableHead className={WIDE}>{t('speedhistory.jitter')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {(expanded ? results : results.slice(0, RECENT)).map((result) => (
            <Row key={result.id} result={result} />
          ))}
        </TableBody>
      </Table>
      {results.length > RECENT ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="self-start pointer-coarse:h-11"
          aria-expanded={expanded}
          onClick={() => onExpand(!expanded)}
        >
          {expanded
            ? t('speedhistory.showRecent')
            : t('speedhistory.showAll', { count: results.length })}
        </Button>
      ) : null}
    </>
  );
}
