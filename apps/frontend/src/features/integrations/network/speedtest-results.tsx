/** One page of tests: speed and latency drawn apart, then listed. */
import type { SpeedtestHistory } from '@homora/contracts';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@homora/ui/table';
import { SeriesChart } from '@/components/series-chart';
import { formatMbps } from '@/lib/data-units';
import { formatDateTime, formatNumber, t } from '@/i18n';

type Result = SpeedtestHistory['results'][number];

const formatMs = (value: number) => `${formatNumber(value, { maximumFractionDigits: 1 })} ms`;

const shown = (value: number | null, format: (value: number) => string) =>
  value === null ? t('speedhistory.notReported') : format(value);

/** Only a completed test measured something. */
const measured = (result: Result, value: number | null) =>
  result.status === 'completed' ? value : null;

export function SpeedtestCharts({ results, name }: { results: readonly Result[]; name: string }) {
  const timed = results
    .filter((result): result is Result & { at: number } => result.at !== null)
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
  const series = (key: 'downloadBps' | 'uploadBps' | 'pingMs' | 'jitterMs', label: string) => ({
    name: label,
    values: timed.map((result) => measured(result, result[key])),
  });
  const jitter = series('jitterMs', t('speedhistory.jitter'));
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-2">
        <h4 className="text-sm font-medium">{t('speedhistory.speed')}</h4>
        <SeriesChart
          {...axis}
          label={t('speedhistory.speedChart', { name })}
          series={[
            series('downloadBps', t('speedhistory.download')),
            series('uploadBps', t('speedhistory.upload')),
          ]}
          format={formatMbps}
        />
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <h4 className="text-sm font-medium">{t('speedhistory.latency')}</h4>
        <SeriesChart
          {...axis}
          label={t('speedhistory.latencyChart', { name })}
          series={[
            series('pingMs', t('speedhistory.ping')),
            // Not every version of the service reports it.
            ...(jitter.values.some((value) => value !== null) ? [jitter] : []),
          ]}
          format={formatMs}
        />
      </div>
    </div>
  );
}

export function SpeedtestList({ results }: { results: readonly Result[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t('speedhistory.time')}</TableHead>
          <TableHead>{t('speedhistory.status')}</TableHead>
          <TableHead>{t('speedhistory.download')}</TableHead>
          <TableHead>{t('speedhistory.upload')}</TableHead>
          <TableHead>{t('speedhistory.ping')}</TableHead>
          <TableHead>{t('speedhistory.jitter')}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {results.map((result) => (
          <TableRow key={result.id}>
            <TableCell>{shown(result.at, formatDateTime)}</TableCell>
            <TableCell>{t(`speedhistory.state.${result.status}`)}</TableCell>
            <TableCell>{shown(measured(result, result.downloadBps), formatMbps)}</TableCell>
            <TableCell>{shown(measured(result, result.uploadBps), formatMbps)}</TableCell>
            <TableCell>{shown(measured(result, result.pingMs), formatMs)}</TableCell>
            <TableCell>{shown(measured(result, result.jitterMs), formatMs)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
