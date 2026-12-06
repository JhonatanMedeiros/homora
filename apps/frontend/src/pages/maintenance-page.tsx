import type { BrowseState } from '@/features/workspace/use-browse-state';
import { LoadErrorAlert } from '@/components/load-error-alert';
import { useViewPreferences } from '@/hooks/use-view-preferences';
import { HealthPill } from '@/features/workspace/health-pill';
import { HomeSidebar } from '@/features/workspace/home/home-sidebar';
import { useHomeArea } from '@/features/workspace/use-home-area';
import { MaintenanceScheduler } from '@/features/monitoring/maintenance-scheduler';
import { MaintenanceWindows } from '@/features/monitoring/maintenance-windows';
import { useMinWidth } from '@/hooks/use-min-width';
import { useIsMobile } from '@/hooks/use-mobile';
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
  const { uptimeRange, setArrange } = useViewPreferences();
  const { sources, hostData, model, health, actions, categories } = useHomeArea(
    data,
    browse,
    uptimeRange,
  );
  const mobile = useIsMobile();
  const wide = useMinWidth(1280) && !mobile && services.length > 0;
  const { windows, loaded, failed, reload } = sources.maintenance;
  const { clock } = sources;
  const toServices = () => {
    setArrange('group');
    navigate('/services');
  };

  const body = (
    <section aria-labelledby="maintenance-title" className="flex min-w-0 flex-col gap-5">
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
      {data.loadError ? (
        <LoadErrorAlert message={data.loadError} onRetry={() => void data.refresh()} />
      ) : data.loaded && services.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('maintview.noServices')}</p>
      ) : (
        <MaintenanceScheduler services={services} onScheduled={reload} />
      )}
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
  if (!wide) return body;
  return (
    <div className="grid grid-cols-[13rem_minmax(0,1fr)] gap-6">
      <HomeSidebar
        data={data}
        hostData={hostData}
        health={health}
        browse={browse}
        categories={categories}
        onShowHosts={() => {
          setArrange('host');
          navigate('/services');
        }}
        onProbes={() => navigate('/manage/probes')}
        onChosen={toServices}
      />
      {body}
    </div>
  );
}
