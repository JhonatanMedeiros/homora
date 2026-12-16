import { isDegraded } from '@homora/shared';
import { Badge } from '@homora/ui/badge';
import { Skeleton } from '@homora/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@homora/ui/table';
import { formatNumber, t } from '@/i18n/index';
import { reasonText } from '@/lib/failure-text';
import { Panel } from '@/features/monitoring/service-details/detail-parts';

import { type ServiceDetailView } from './service-detail-model';

type Check = NonNullable<ServiceDetailView['detail']['insights']>['recent'][number];

/** One check: when, its result, its latency and what it found. */
function CheckRow({ check, monitor }: { check: Check; monitor: ServiceDetailView['monitor'] }) {
  const slow = isDegraded(monitor, check.status, check.latencyMs);
  return (
    <TableRow>
      <TableCell className="font-mono">
        {new Intl.DateTimeFormat(undefined, { timeStyle: 'medium' }).format(check.observedAt)}
      </TableCell>
      <TableCell>
        <Badge
          variant={check.status === 'unavailable' ? 'destructive' : slow ? 'warning' : 'secondary'}
        >
          {check.status === 'unavailable'
            ? t('detail.checks.failed')
            : check.status === 'unknown'
              ? t('detail.checks.unknown')
              : slow
                ? t('detail.checks.slow')
                : t('detail.checks.ok')}
        </Badge>
      </TableCell>
      <TableCell className="font-mono">
        {check.latencyMs === null
          ? t('uptime.none')
          : `${formatNumber(Math.round(check.latencyMs))} ms`}
      </TableCell>
      <TableCell className="font-mono text-muted-foreground">
        {check.status === 'unavailable' || check.reason === 'connectivity-lost'
          ? reasonText(check.reason, check.httpStatus)
          : [
              check.httpStatus ? `HTTP ${check.httpStatus}` : null,
              slow && monitor?.degradedLatencyMs
                ? t('detail.checks.slowDetail', { ms: monitor.degradedLatencyMs })
                : null,
            ]
              .filter(Boolean)
              .join(' · ') || t('uptime.none')}
      </TableCell>
    </TableRow>
  );
}

/** The latest checks and what each one found. */
export function DetailChecks({ screen }: { screen: ServiceDetailView }) {
  const { detail, monitor } = screen;
  return (
    <Panel title={t('detail.checks.title')}>
      {!detail.insights && !detail.insightsFailed && <Skeleton className="h-28 w-full" />}
      {detail.insights && detail.insights.recent.length === 0 && (
        <p className="text-muted-foreground">{t('detail.checks.none')}</p>
      )}
      {detail.insights && detail.insights.recent.length > 0 && (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('detail.checks.time')}</TableHead>
              <TableHead>{t('detail.checks.result')}</TableHead>
              <TableHead>{t('detail.checks.latency')}</TableHead>
              <TableHead>{t('detail.checks.detail')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {detail.insights.recent.map((check) => (
              <CheckRow key={check.observedAt} check={check} monitor={monitor} />
            ))}
          </TableBody>
        </Table>
      )}
    </Panel>
  );
}
