import { useState } from 'react';
import { type Service, type UptimeRange } from '@homora/shared';
import { useNow } from '@/hooks/use-now';
import { useStatusOverview } from '@/hooks/use-status-overview';
import { useServiceDetail } from '@/features/monitoring/use-service-detail';
import { t } from '@/i18n';
import { heatUptime, longestClean, reasonShares } from '@/features/monitoring/detail-view';
import { type ServiceStatus } from '@/lib/services';
import { describeStatus } from '@/lib/status-text';
import { DAY, INITIAL_INCIDENTS } from '@/features/monitoring/detail-format';

/** Fewer measured periods than this are listed in the summary line, not charted. */
export const MIN_CHART_POINTS = 3;

export const SPAN = { '24h': DAY, '7d': 7 * DAY, '30d': 30 * DAY } as const;

/** What the detail screen keeps between renders: the period, the open dialogs and the readings. */
export function useServiceDetailState(id: number) {
  const overview = useStatusOverview();
  const [range, setRange] = useState<UptimeRange>('24h');
  const [allIncidents, setAllIncidents] = useState(false);
  const [investigationId, setInvestigationId] = useState<number | null>(null);
  const now = useNow();
  const [maintenanceVersion, setMaintenanceVersion] = useState(0);
  const [scheduling, setScheduling] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [timelineId, setTimelineId] = useState<number | null>(null);
  const [incidentsVersion, setIncidentsVersion] = useState(0);
  const detail = useServiceDetail(id, range, maintenanceVersion, incidentsVersion);
  const reloadIncidents = () => setIncidentsVersion((value) => value + 1);
  return {
    overview,
    range,
    setRange,
    allIncidents,
    setAllIncidents,
    investigationId,
    setInvestigationId,
    now,
    setMaintenanceVersion,
    scheduling,
    setScheduling,
    reporting,
    setReporting,
    timelineId,
    setTimelineId,
    detail,
    reloadIncidents,
  };
}

type Input = ReturnType<typeof useServiceDetailState> & {
  id: number;
  service: Service;
  statuses: Record<number, ServiceStatus>;
  blockedIds: Set<number>;
  navigate: (path: string) => void;
};

/** Everything the screen shows about a service that exists, worked out from its readings. */
export function serviceDetailModel(input: Input) {
  const { id, service, statuses, blockedIds, overview, detail, now, allIncidents } = input;
  const monitor = overview?.settings[id];
  const incident = overview?.open[id];
  const status = statuses[id];
  const view = describeStatus(status, blockedIds.has(id), {
    monitor,
    downSince: incident?.startedAt ?? null,
    now,
    checkType: service.checkType,
    maintenanceUntil: detail.maintenance?.find((item) => item.startsAt <= now && item.endsAt > now)
      ?.endsAt,
  });
  const incidents = detail.incidents;
  const recentIncidents = incidents?.filter((item) => item.startedAt >= now - 30 * DAY) ?? [];
  const recovered = recentIncidents.filter((item) => item.endedAt !== null);
  const mttr =
    recovered.length > 0
      ? recovered.reduce((sum, item) => sum + ((item.endedAt ?? 0) - item.startedAt), 0) /
        recovered.length
      : null;
  const heat = detail.insights?.heat ?? [];
  const oldest = heat.find((row) => row.up + row.down + row.unknown > 0)?.hour;
  const firstData = oldest ?? now - 30 * DAY;
  /** How far back the checks actually go; a longer period only says what this stretch did. */
  const measuredFor = oldest === undefined ? null : Math.max(0, now - oldest);
  const clean = incidents
    ? longestClean(incidents, Math.max(firstData, now - 90 * DAY), now)
    : null;
  const target = overview?.sla.targetPct;
  const kpis: { range: '24h' | '7d' | '30d'; context: string }[] = [
    { range: '24h', context: t('detail.delta.day') },
    { range: '7d', context: t('detail.delta.week') },
    { range: '30d', context: t('detail.delta.month') },
  ];
  const uptime90 = detail.insights ? heatUptime(heat) : null;
  const shown = allIncidents ? incidents : incidents?.slice(0, INITIAL_INCIDENTS);
  // A reported incident can be open beside a measured one.
  const openIncidents =
    incidents?.filter((item) => item.endedAt === null).length ?? (incident ? 1 : 0);
  const shares = detail.insights ? reasonShares(detail.insights.reasons) : [];
  const state = view.state;
  const latencySeries = detail.latency;
  // One or two buckets draw as stray dots, which reads as a broken chart.
  const measured = latencySeries?.points.filter((point) => point.checks > 0).length ?? 0;
  const hasLatency = measured > 0;

  return {
    ...input,
    monitor,
    incident,
    view,
    incidents,
    recentIncidents,
    status,
    mttr,
    measuredFor,
    clean,
    target,
    kpis,
    uptime90,
    shown,
    openIncidents,
    shares,
    state,
    latencySeries,
    measured,
    hasLatency,
    heat,
  };
}

export type ServiceDetailView = ReturnType<typeof serviceDetailModel>;
