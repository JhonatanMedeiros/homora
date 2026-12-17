import { Disclosure } from '@homora/ui/disclosure';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@homora/ui/table';
import type { ResponseOf } from '@homora/contracts';
import { capacity } from '@homora/contracts';
import { formatDateTime, getLocale, t } from '@/i18n/index';

type Bucket = ResponseOf<typeof capacity.history>['buckets'][number];
type Policy = ResponseOf<typeof capacity.list>['series'][number]['policy'];
type ChartProps = {
  buckets: Bucket[];
  from: number;
  span: number;
  interval: number;
  policy: Policy;
  truncated: boolean;
};

function chartRuns(buckets: Bucket[], from: number, span: number, interval: number, max: number) {
  const runs: string[][] = [];
  for (let i = 0; i < buckets.length; i++) {
    const b = buckets[i]!;
    if (
      i === 0 ||
      b.at - buckets[i - 1]!.at > interval ||
      b.count < b.expected ||
      buckets[i - 1]!.count < buckets[i - 1]!.expected
    )
      runs.push([]);
    const x = ((b.at - from) / span) * 100;
    const y = 100 - (((b.usedSum / b.totalSum) * 100) / max) * 100;
    runs.at(-1)!.push(`${x},${y}`);
  }
  return runs;
}
function CapacityPlot({ runs, policy, max }: { runs: string[][]; policy: Policy; max: number }) {
  return (
    <svg
      role="img"
      aria-label={t('capacitySettings.chartLabel')}
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className="h-32 w-full overflow-visible text-info"
    >
      {policy &&
        [policy.attention, policy.critical].map((threshold) => (
          <line
            key={threshold}
            x1="0"
            x2="100"
            y1={100 - (threshold / max) * 100}
            y2={100 - (threshold / max) * 100}
            stroke="currentColor"
            className={threshold === policy.critical ? 'text-destructive' : 'text-warning'}
            strokeOpacity="0.85"
            strokeDasharray="2 2"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      {runs.map((run) =>
        run.length === 1 ? (
          <circle
            key={run[0]}
            cx={run[0]!.split(',')[0]}
            cy={run[0]!.split(',')[1]}
            r="1"
            fill="currentColor"
          />
        ) : (
          <polyline
            key={run[0]}
            points={run.join(' ')}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
        ),
      )}
    </svg>
  );
}
function CapacityTable({ buckets }: { buckets: Bucket[] }) {
  const number = new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1 });
  return (
    <Disclosure label={t('capacitySettings.table')}>
      <div className="max-h-64 overflow-auto">
        <Table className="w-full text-left text-sm">
          <TableHeader>
            <TableRow>
              <TableHead>{t('capacitySettings.time')}</TableHead>
              <TableHead>{t('capacitySettings.usage')}</TableHead>
              <TableHead>{t('capacitySettings.coverage')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {buckets.map((b) => (
              <TableRow key={b.at}>
                <TableCell>{formatDateTime(b.at)}</TableCell>
                <TableCell>{number.format((b.usedSum / b.totalSum) * 100)}%</TableCell>
                <TableCell>
                  {b.count}/{b.expected}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Disclosure>
  );
}
export function CapacityChart({ buckets, from, span, interval, policy, truncated }: ChartProps) {
  const number = new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1 });
  const max = Math.max(100, ...buckets.map((b) => b.max * 100));
  const runs = chartRuns(buckets, from, span, interval, max);
  return (
    <>
      <CapacityPlot runs={runs} policy={policy} max={max} />
      {policy && (
        <p className="text-xs text-muted-foreground">
          {t('capacitySettings.thresholds', {
            attention: number.format(policy.attention),
            critical: number.format(policy.critical),
          })}
        </p>
      )}
      <div className="flex justify-between gap-2 text-xs text-muted-foreground">
        <span>{formatDateTime(buckets[0]!.at)}</span>
        <span>{formatDateTime(buckets.at(-1)!.at)}</span>
      </div>
      {buckets.some(
        (b, i) => b.count < b.expected || (i > 0 && b.at - buckets[i - 1]!.at > interval),
      ) && <p className="text-sm text-muted-foreground">{t('capacitySettings.partial')}</p>}
      {truncated && (
        <p className="text-sm text-muted-foreground">{t('capacitySettings.truncated')}</p>
      )}
      <CapacityTable buckets={buckets} />
    </>
  );
}
