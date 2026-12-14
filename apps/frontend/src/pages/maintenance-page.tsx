import { Button } from '@homora/ui/button';
import type { BrowseState } from '@/features/workspace/use-browse-state';
import { LoadErrorAlert } from '@/components/load-error-alert';
import { useViewPreferences } from '@/hooks/use-view-preferences';
import { HealthPill } from '@/features/workspace/health-pill';
import { useHomeArea } from '@/features/workspace/use-home-area';
import { MaintenanceScheduler } from '@/features/monitoring/maintenance-scheduler';
import { MaintenanceWindows } from '@/features/monitoring/maintenance-windows';
import type { useServices } from '@/features/catalog/use-services';
import { t } from '@/i18n';

type Props = {
  data: ReturnType<typeof useServices>;
  browse: BrowseState;
  navigate: (path: string, replace?: boolean) => void;
};

/** Every maintenance window that is open or ahead, and the way to schedule one. */
export function MaintenancePage({ data, browse, navigate }: Props) {
  const { services } = data;
  const { uptimeRange } = useViewPreferences();
  const { sources, model, health, actions } = useHomeArea(data, browse, uptimeRange);
  const { windows, loaded, failed, reload } = sources.maintenance;
  const { clock } = sources;
  return (
    <section
      aria-labelledby="maintenance-title"
      className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-6"
    >
      <HealthPill
        data={data}
        sources={sources}
        health={health}
        impacts={model.impacts}
        range={uptimeRange}
        onService={(id) => navigate(`/services/${id}`)}
        onProbes={() => navigate('/manage/probes')}
        onConnections={() => navigate('/manage/integrations')}
        onAcknowledge={(members, minutes) => void actions.acknowledge(members, minutes)}
      />
      <header className="flex flex-col gap-1">
        <h1 id="maintenance-title" className="text-2xl md:text-3xl">
          {t('maintview.title')}
        </h1>
        <p className="max-w-prose text-sm text-muted-foreground">{t('maintview.description')}</p>
      </header>
      <div className="rounded-xl border bg-card p-4">
        {data.loadError ? (
          <LoadErrorAlert message={data.loadError} onRetry={() => void data.refresh()} />
        ) : data.loaded && services.length === 0 ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-muted-foreground">{t('maintview.noServices')}</p>
            <Button onClick={() => navigate('/manage/services/new')}>{t('nav.newService')}</Button>
          </div>
        ) : (
          <MaintenanceScheduler services={services} onScheduled={reload} />
        )}
      </div>
      <MaintenanceWindows
        windows={windows}
        loaded={loaded}
        failed={failed}
        clock={clock}
        services={services}
        reload={reload}
        navigate={navigate}
      />
    </section>
  );
}
