import { type Service } from '@homora/shared';
import { MaintenancePanel } from '@/features/monitoring/maintenance-panel';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';
import { type ServiceStatus } from '@/lib/services';
import { Skeletons } from '@/features/monitoring/detail-parts';

import { serviceDetailModel, useServiceDetailState } from './service-detail-model';
import { DetailHeading, LiveIncident } from './service-detail-sections';
import { DetailDialogs } from './service-detail-dialogs';
import { DetailFigures } from '@/features/monitoring/service-detail-figures';
import { DetailLatency } from '@/features/monitoring/service-detail-latency';
import { DetailChecks } from '@/features/monitoring/service-detail-checks';
import { DetailIncidents } from '@/features/monitoring/service-detail-incidents';
import { DetailPatterns } from '@/features/monitoring/service-detail-patterns';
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
  const { detail, kpis, setMaintenanceVersion, now } = screen;

  return (
    <div className="flex flex-col gap-5">
      <DetailHeading screen={screen} />
      <DetailDialogs screen={screen} services={services} />
      <LiveIncident screen={screen} />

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
    </div>
  );
}
