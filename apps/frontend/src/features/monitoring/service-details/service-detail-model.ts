import { useState } from 'react';
import { type MonitorSettings, type Service, type UptimeRange } from '@homora/shared';
import { useNow } from '@/hooks/use-now';
import { useStatusOverview } from '@/hooks/use-status-overview';
import { useServiceDetail } from '@/features/monitoring/service-details/use-service-detail';
import { t } from '@/i18n/index';
import {
  heatUptime,
  longestClean,
  reasonShares,
} from '@/features/monitoring/service-details/detail-view';
import { type ServiceStatus } from '@/lib/services';
import { describeStatus } from '@/lib/status-text';
import { DAY, INITIAL_INCIDENTS } from '@/features/monitoring/service-details/detail-format';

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

type Incidents = Input['detail']['incidents'];

/** The incidents of the last 30 days, the mean time to recover from them and how many are open. */
function incidentFigures(incidents: Incidents, now: number, measuredOpen: boolean) {
  const recentIncidents = incidents?.filter((item) => item.startedAt >= now - 30 * DAY) ?? [];
  const recovered = recentIncidents.filter((item) => item.endedAt !== null);
  const mttr =
    recovered.length > 0
      ? recovered.reduce((sum, item) => sum + ((item.endedAt ?? 0) - item.startedAt), 0) /
        recovered.length
      : null;
  // A reported incident can be open beside a measured one.
  const openIncidents =
    incidents?.filter((item) => item.endedAt === null).length ?? (measuredOpen ? 1 : 0);
  return { recentIncidents, mttr, openIncidents };
}

/** How far back the checks go, and the longest stretch without an incident in it. */
function measuredSpan(
  heat: { hour: number; up: number; down: number; unknown: number }[],
  incidents: Incidents,
  now: number,
) {
  const oldest = heat.find((row) => row.up + row.down + row.unknown > 0)?.hour;
  const firstData = oldest ?? now - 30 * DAY;
  // A longer period than the checks cover only says what this stretch did.
  const measuredFor = oldest === undefined ? null : Math.max(0, now - oldest);
  const clean = incidents
    ? longestClean(incidents, Math.max(firstData, now - 90 * DAY), now)
    : null;
  return { measuredFor, clean };
}

/** The periods with an availability figure, each compared with the one before it. */
function kpiPeriods(): { range: '24h' | '7d' | '30d'; context: string }[] {
  return [
    { range: '24h', context: t('detail.delta.day') },
    { range: '7d', context: t('detail.delta.week') },
    { range: '30d', context: t('detail.delta.month') },
  ];
}

/** The state of the card in words, as the cards show it. */
function statusView(
  input: Input,
  monitor: Pick<MonitorSettings, 'degradedLatencyMs'> | undefined,
  downSince: number | null,
) {
  const { id, service, statuses, blockedIds, detail, now } = input;
  return describeStatus(statuses[id], blockedIds.has(id), {
    monitor,
    downSince,
    now,
    checkType: service.checkType,
    maintenanceUntil: detail.maintenance?.find((item) => item.startsAt <= now && item.endsAt > now)
      ?.endsAt,
  });
}

/** Everything the screen shows about a service that exists, worked out from its readings. */
export function serviceDetailModel(input: Input) {
  const { id, statuses, overview, detail, now, allIncidents } = input;
  const monitor = overview?.settings[id];
  const incident = overview?.open[id];
  const status = statuses[id];
  const view = statusView(input, monitor, incident?.startedAt ?? null);
  const incidents = detail.incidents;
  const { recentIncidents, mttr, openIncidents } = incidentFigures(
    incidents,
    now,
    Boolean(incident),
  );
  const heat = detail.insights?.heat ?? [];
  const { measuredFor, clean } = measuredSpan(heat, incidents, now);
  const target = overview?.sla.targetPct;
  const kpis = kpiPeriods();
  const uptime90 = detail.insights ? heatUptime(heat) : null;
  const shown = allIncidents ? incidents : incidents?.slice(0, INITIAL_INCIDENTS);
  const shares = detail.insights ? reasonShares(detail.insights.reasons) : [];
  const latencySeries = detail.latency;
  // One or two buckets draw as stray dots, which reads as a broken chart.
  const measured = latencySeries?.points.filter((point) => point.checks > 0).length ?? 0;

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
    state: view.state,
    latencySeries,
    measured,
    hasLatency: measured > 0,
    heat,
  };
}

export type ServiceDetailView = ReturnType<typeof serviceDetailModel>;
