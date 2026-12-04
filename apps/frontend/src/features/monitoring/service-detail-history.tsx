import {
  IncidentActions,
  IncidentStateBadges,
} from '@/features/monitoring/incidents/incident-row-parts';
import { CERT_WARNING_DAYS, isDegraded } from '@homora/shared';
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { Skeleton } from '@homora/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@homora/ui/table';
import { formatDateTime, formatNumber, formatShortDateTime, t } from '@/i18n';
import { formatDuration, reasonText } from '@/lib/failure-text';
import { cn } from '@homora/ui/lib/utils';
import { Panel, HeatMap, Legend } from '@/features/monitoring/detail-parts';
import { DAY, INITIAL_INCIDENTS, HEAT_CLASS } from '@/features/monitoring/detail-format';

import { type ServiceDetailView } from './service-detail-model';

/** Ninety days of availability, failure reasons and the hours that fail. */
export function DetailPatterns({ screen }: { screen: ServiceDetailView }) {
  const { now, detail, status, shares } = screen;
  return (
    <>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,21rem),1fr))] items-start gap-5">
        <Panel
          title={t('detail.heat.title')}
          actions={
            <Legend>
              <span className="ml-auto flex items-center gap-1.5">
                {t('detail.heat.less')}
                {(['down', 'warn', 'high', 'full'] as const).map((level) => (
                  <i
                    key={level}
                    aria-hidden="true"
                    className={cn('size-3 rounded-[3px]', HEAT_CLASS[level])}
                  />
                ))}
                {t('detail.heat.more')}
              </span>
            </Legend>
          }
        >
          {detail.insights ? (
            <HeatMap insights={detail.insights} now={now} />
          ) : detail.insightsFailed ? (
            <p className="text-muted-foreground">{t('detail.loadError')}</p>
          ) : (
            <Skeleton className="h-40 w-full" />
          )}
        </Panel>

        <Panel title={t('detail.reasons.title')}>
          {!detail.insights && !detail.insightsFailed && <Skeleton className="h-32 w-full" />}
          {detail.insightsFailed && (
            <p className="text-muted-foreground">{t('detail.loadError')}</p>
          )}
          {detail.insights && shares.length === 0 && (
            <p className="text-muted-foreground">{t('detail.reasons.none')}</p>
          )}
          {shares.length > 0 && (
            <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
              {shares.map((share) => (
                <li
                  key={share.key}
                  className="grid grid-cols-[minmax(0,9.5rem)_1fr_3rem] items-center gap-2.5 text-[0.8125rem]"
                >
                  <span className="truncate">{reasonText(share.reason, share.httpStatus)}</span>
                  <span className="h-2 overflow-hidden rounded-full bg-muted">
                    <b
                      className="block h-full rounded-full bg-primary"
                      style={{ width: `${share.pct}%` }}
                    />
                  </span>
                  <span className="text-right font-mono">{share.pct}%</span>
                </li>
              ))}
            </ul>
          )}
          {typeof status?.certExpiresAt === 'number' && (
            <dl className="m-0 mt-2 grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 border-t pt-3.5 text-sm">
              <dt className="text-muted-foreground">{t('detail.cert.title')}</dt>
              <dd className="m-0 flex flex-wrap items-center gap-2">
                {(() => {
                  const days = Math.ceil((status.certExpiresAt - now) / DAY);
                  const expired = days < 0;
                  const soon = !expired && days <= CERT_WARNING_DAYS;
                  return (
                    <>
                      <Badge variant={expired ? 'destructive' : soon ? 'warning' : 'success'}>
                        {t(
                          expired
                            ? 'detail.cert.expired'
                            : soon
                              ? 'detail.cert.expiring'
                              : 'detail.cert.valid',
                        )}
                      </Badge>
                      <span className="font-mono text-[0.8125rem]">
                        {expired
                          ? t('detail.cert.expiredOn', {
                              date: formatDateTime(status.certExpiresAt),
                            })
                          : t('detail.cert.expires', {
                              days,
                              date: formatDateTime(status.certExpiresAt),
                            })}
                      </span>
                    </>
                  );
                })()}
              </dd>
            </dl>
          )}
        </Panel>
      </div>
    </>
  );
}

/** The incidents of the service, newest first. */
export function DetailIncidents({ screen }: { screen: ServiceDetailView }) {
  const {
    allIncidents,
    setAllIncidents,
    setInvestigationId,
    now,
    setTimelineId,
    detail,
    incidents,
    shown,
    openIncidents,
  } = screen;
  return (
    <>
      <Panel
        title={t('detail.incidents.title')}
        actions={
          openIncidents > 0 ? (
            <Badge variant="destructive">
              {t('detail.incidents.ongoing', { count: openIncidents })}
            </Badge>
          ) : undefined
        }
      >
        {!incidents && !detail.incidentsFailed && <Skeleton className="h-28 w-full" />}
        {detail.incidentsFailed && !incidents && (
          <p className="text-muted-foreground">{t('incidents.error')}</p>
        )}
        {incidents && incidents.length === 0 && (
          <p className="text-muted-foreground">{t('incidents.none')}</p>
        )}
        {shown && shown.length > 0 && (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('detail.incidents.start')}</TableHead>
                  <TableHead className="max-sm:hidden">{t('detail.incidents.end')}</TableHead>
                  <TableHead>{t('detail.incidents.duration')}</TableHead>
                  <TableHead>{t('detail.incidents.reason')}</TableHead>
                  <TableHead>{t('detail.incidents.state')}</TableHead>
                  <TableHead>
                    <span className="sr-only">{t('investigation.open')}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((item) => (
                  <TableRow key={item.id} className="align-top">
                    <TableCell className="font-mono">
                      {formatShortDateTime(item.startedAt)}
                    </TableCell>
                    <TableCell className="font-mono max-sm:hidden">
                      {item.endedAt === null ? t('uptime.none') : formatShortDateTime(item.endedAt)}
                    </TableCell>
                    <TableCell
                      className={cn('font-mono', item.endedAt === null && 'text-destructive')}
                    >
                      {formatDuration((item.endedAt ?? now) - item.startedAt)}
                      {item.endedAt === null && '…'}
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      {reasonText(item.reason, item.httpStatus)}
                      {item.origin !== 'manual' && (
                        <div className="text-xs text-muted-foreground">
                          {t('detail.incidents.checks', { count: item.failedChecks })}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <IncidentStateBadges incident={item} />
                    </TableCell>
                    <TableCell>
                      <IncidentActions
                        incident={item}
                        onUpdates={() => setTimelineId(item.id)}
                        onInvestigate={() => setInvestigationId(item.id)}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {!allIncidents && incidents && incidents.length > INITIAL_INCIDENTS && (
              <Button
                variant="outline"
                size="sm"
                className="self-start"
                onClick={() => setAllIncidents(true)}
              >
                {t('detail.incidents.more')}
              </Button>
            )}
          </>
        )}
      </Panel>
    </>
  );
}

/** The latest checks and what each one found. */
export function DetailChecks({ screen }: { screen: ServiceDetailView }) {
  const { detail, monitor } = screen;
  return (
    <>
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
              {detail.insights.recent.map((check) => {
                const slow = isDegraded(monitor, check.status, check.latencyMs);
                return (
                  <TableRow key={check.observedAt}>
                    <TableCell className="font-mono">
                      {new Intl.DateTimeFormat(undefined, { timeStyle: 'medium' }).format(
                        check.observedAt,
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          check.status === 'unavailable'
                            ? 'destructive'
                            : slow
                              ? 'warning'
                              : 'secondary'
                        }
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
                      {check.status === 'unavailable'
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
              })}
            </TableBody>
          </Table>
        )}
      </Panel>
    </>
  );
}
