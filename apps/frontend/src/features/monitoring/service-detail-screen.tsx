import { IncidentInvestigationDialog } from '@/features/monitoring/investigation/incident-investigation-dialog';
import { IncidentTimelineDialog } from '@/features/monitoring/incidents/incident-timeline-dialog';
import { ReportIncidentDialog } from '@/features/monitoring/incidents/report-incident-dialog';
import { type Service } from '@homora/shared';
import { MaintenanceDialog } from '@/features/monitoring/maintenance-dialog';
import { MaintenancePanel } from '@/features/monitoring/maintenance-panel';
import { Button } from '@homora/ui/button';
import { formatTime, t } from '@/i18n';
import { type ServiceStatus } from '@/lib/services';
import { formatDuration, reasonText } from '@/lib/failure-text';
import { Skeletons } from '@/features/monitoring/detail-parts';

import { serviceDetailModel, useServiceDetailState } from './service-detail-model';
import { DetailHeading, DetailFigures, DetailLatency } from './service-detail-sections';
import {
  DetailPatterns,
  DetailIncidents,
  DetailChecks,
} from '@/features/monitoring/service-detail-history';
type Props = {
  id: number;
  services: Service[];
  loaded: boolean;
  statuses: Record<number, ServiceStatus>;
  blockedIds: Set<number>;
  navigate: (path: string) => void;
};

/** One service in depth: the numbers, latency over time, 90 days of availability, why it failed and its incidents. */
export function ServiceDetailPage({ id, services, loaded, statuses, blockedIds, navigate }: Props) {
  const state = useServiceDetailState(id);
  const service = services.find((item) => item.id === id);
  if (!loaded) return <Skeletons />;
  if (!service)
    return (
      <section className="flex flex-col items-start gap-4">
        <h1 className="text-3xl">{t('detail.notFound')}</h1>
        <Button onClick={() => navigate('/')}>{t('route.home')}</Button>
      </section>
    );

  const screen = serviceDetailModel({ ...state, id, service, statuses, blockedIds, navigate });
  const { detail, scheduling, setScheduling, incident, kpis, setMaintenanceVersion, reporting } =
    screen;
  const { setReporting, reloadIncidents, investigationId, setInvestigationId, timelineId } = screen;
  const { setTimelineId, now, incidents } = screen;

  return (
    <div className="flex flex-col gap-5">
      <DetailHeading screen={screen} />
      <ReportIncidentDialog
        open={reporting}
        serviceId={id}
        serviceName={service.name}
        onOpenChange={setReporting}
        onReported={reloadIncidents}
      />
      {scheduling && (
        <MaintenanceDialog
          open
          serviceId={id}
          serviceName={service.name}
          services={services}
          onOpenChange={setScheduling}
          onScheduled={() => setMaintenanceVersion((value) => value + 1)}
        />
      )}

      {incident && (
        <section
          aria-label={t('detail.live.title')}
          className="flex flex-wrap items-center gap-x-6 gap-y-1.5 rounded-xl border border-destructive/50 bg-destructive/14 px-4 py-3.5"
        >
          <b className="text-destructive">{t('detail.live.title')}</b>
          <span>
            {t('detail.live.since', {
              time: formatTime(incident.startedAt),
              duration: formatDuration(now - incident.startedAt),
            })}
          </span>
          <span className="font-mono">{reasonText(incident.reason, incident.httpStatus)}</span>
          <span className="text-muted-foreground">
            {t('detail.live.checks', { count: incident.failedChecks })}
          </span>
        </section>
      )}

      {kpis.every(({ range: key }) => detail.uptime[key]?.uptimePct === null) && (
        <p role="status" className="text-sm text-muted-foreground">
          {t('detail.collecting')}
        </p>
      )}

      <DetailFigures screen={screen} />

      <DetailLatency screen={screen} />

      <DetailPatterns screen={screen} />

      <DetailIncidents screen={screen} />

      <MaintenancePanel
        windows={detail.maintenance}
        failed={detail.maintenanceFailed}
        now={now}
        onChanged={() => setMaintenanceVersion((value) => value + 1)}
      />

      <DetailChecks screen={screen} />
      <IncidentInvestigationDialog
        incidentId={investigationId}
        onClose={() => setInvestigationId(null)}
      />
      <IncidentTimelineDialog
        serviceId={id}
        incident={incidents?.find((item) => item.id === timelineId) ?? null}
        onClose={() => setTimelineId(null)}
        onChanged={reloadIncidents}
      />
    </div>
  );
}
