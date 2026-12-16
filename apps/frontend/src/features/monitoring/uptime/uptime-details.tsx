import { useEffect, useState } from 'react';
import { useUptimeDetails } from '@/features/monitoring/uptime/use-uptime-details';
import {
  UPTIME_RANGES,
  type Incident,
  type Service,
  type UptimeRange,
  type UptimeSummary,
} from '@homora/shared';
import { ToggleGroup, ToggleGroupItem } from '@homora/ui/toggle-group';
import { formatShortDateTime, formatTime, t } from '@/i18n/index';
import { cn } from '@homora/ui/lib/utils';
import { formatDuration, reasonText } from '@/lib/failure-text';
import { incidents as incidentRoutes } from '@homora/contracts';
import { api } from '@/lib/api-client';

import { rangeLabel } from './uptime-format';

type RecentIncidentsProps = {
  serviceId: number;
  refreshKey: number;
};

/** One incident: when it began, how long it lasted and why. */
function RecentIncident({ incident }: { incident: Incident }) {
  return (
    <li className="flex items-start gap-2">
      <span
        aria-hidden="true"
        className={cn(
          'mt-1.5 size-2 shrink-0 rounded-full',
          incident.endedAt === null ? 'bg-destructive' : 'bg-warning',
        )}
      />
      <div className="min-w-0">
        <div className="font-medium">
          {formatShortDateTime(incident.startedAt)} ·{' '}
          {incident.endedAt === null
            ? t('incidents.ongoing')
            : formatDuration(incident.endedAt - incident.startedAt)}
        </div>
        <div className="text-muted-foreground">
          {reasonText(incident.reason, incident.httpStatus)}
          {incident.endedAt !== null &&
            ` · ${t('incidents.recovered', { time: formatTime(incident.endedAt) })}`}
        </div>
      </div>
    </li>
  );
}

/** The latest incidents of a service, newest first; the card shows the few that matter now. */
export function RecentIncidents({ serviceId, refreshKey }: RecentIncidentsProps) {
  const [state, setState] = useState<
    { key: string; incidents: Incident[] } | { key: string; error: true }
  >();
  const key = `${serviceId}:${refreshKey}`;
  useEffect(() => {
    let active = true;
    api
      .request(incidentRoutes.list, { params: { id: String(serviceId) }, query: { limit: 3 } })
      .then((data) => {
        if (!Array.isArray(data?.incidents)) throw new TypeError();
        if (active) setState({ key, incidents: data.incidents });
        return null;
      })
      .catch(() => active && setState({ key, error: true }));
    return () => {
      active = false;
    };
  }, [serviceId, key]);
  const current = state?.key === key ? state : undefined;
  return (
    <section aria-label={t('incidents.title')} className="flex flex-col gap-1.5 border-t pt-2.5">
      <h3 className="text-xs font-medium text-muted-foreground">{t('incidents.title')}</h3>
      {!current && <p className="text-muted-foreground">{t('incidents.loading')}</p>}
      {current && 'error' in current && (
        <p className="text-muted-foreground">{t('incidents.error')}</p>
      )}
      {current && 'incidents' in current && current.incidents.length === 0 && (
        <p className="text-muted-foreground">{t('incidents.none')}</p>
      )}
      {current && 'incidents' in current && (
        <ul className="flex flex-col gap-2">
          {current.incidents.map((incident) => (
            <RecentIncident key={incident.id} incident={incident} />
          ))}
        </ul>
      )}
    </section>
  );
}

type UptimeDetailsProps = {
  id: string;
  service: Service;
  summary: UptimeSummary;
  range: UptimeRange;
  onRangeChange: (range: UptimeRange) => void;
};

const ms = (value: number | null) =>
  value === null ? t('uptime.none') : `${Math.round(value)} ms`;

export function UptimeDetails({ id, service, summary, range, onRangeChange }: UptimeDetailsProps) {
  // The batch omits percentiles; this hook loads p95 for the expanded single-service detail.
  const p95 = useUptimeDetails(service.id, range, summary.checks);
  const facts: [string, string][] = [
    [t('uptime.latency'), ms(summary.lastLatencyMs)],
    [t('uptime.p95'), p95 === 'loading' ? '…' : p95 === 'error' ? t('uptime.error') : ms(p95)],
    [
      t('uptime.checks'),
      t('uptime.checksValue', {
        checks: summary.checks,
        down: summary.downChecks,
        unknown: summary.unknownChecks,
      }),
    ],
  ];
  return (
    <div id={id} className="flex flex-col gap-2.5 border-t pt-2.5 text-[0.8125rem]">
      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        value={range}
        onValueChange={(value) => {
          const next = UPTIME_RANGES.find((item) => item === value);
          if (next) onRangeChange(next);
        }}
        aria-label={t('uptime.range')}
        className="w-full"
      >
        {UPTIME_RANGES.map((item) => (
          <ToggleGroupItem key={item} value={item} className="flex-1 pointer-coarse:h-11">
            {rangeLabel(item)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3.5 gap-y-1.5">
        {facts.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="min-w-0 break-words">{value}</dd>
          </div>
        ))}
      </dl>
      {summary.reconfigured && <p className="text-muted-foreground">{t('uptime.reconfigured')}</p>}
      <RecentIncidents serviceId={service.id} refreshKey={summary.downChecks} />
    </div>
  );
}
