import { Button } from '@homora/ui/button';
import { LoadErrorAlert } from '@/components/load-error-alert';
import { PageHeader } from '@/components/page-header';
import { useNow } from '@/hooks/use-now';
import { useMaintenance } from '@/features/monitoring/maintenance/index';
import { MaintenanceScheduler } from '@/features/monitoring/maintenance/index';
import { MaintenanceWindows } from '@/features/monitoring/maintenance/index';
import type { useServices } from '@/features/catalog/use-services';
import { t } from '@/i18n';

type Props = {
  data: ReturnType<typeof useServices>;
  navigate: (path: string, replace?: boolean) => void;
  request?: { serviceId: number; key: string };
};

/** Every maintenance window that is open or ahead, and the way to schedule one. */
export function MaintenancePage({ data, navigate, request }: Props) {
  const { services } = data;
  const { windows, loaded, failed, reload } = useMaintenance();
  const clock = useNow();
  return (
    <section
      aria-label={t('maintview.title')}
      className="mx-auto flex w-full max-w-4xl min-w-0 flex-col gap-6"
    >
      <PageHeader title={t('maintview.title')} description={t('maintview.description')} />
      <div className="rounded-xl border bg-card p-4">
        {data.loadError ? (
          <LoadErrorAlert message={data.loadError} onRetry={() => void data.refresh()} />
        ) : data.loaded && services.length === 0 ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-muted-foreground">{t('maintview.noServices')}</p>
            <Button onClick={() => navigate('/manage/services/new')}>{t('nav.newService')}</Button>
          </div>
        ) : (
          <MaintenanceScheduler services={services} onScheduled={reload} request={request} />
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
