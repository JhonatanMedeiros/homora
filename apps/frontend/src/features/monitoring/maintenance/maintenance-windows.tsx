import type { Maintenance, Service } from '@homora/shared';
import { CalendarClock } from 'lucide-react';
import { Alert, AlertDescription } from '@homora/ui/alert';
import { Button } from '@homora/ui/button';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@homora/ui/empty';
import { RowListSkeleton } from '@/components/skeletons';
import { t } from '@/i18n/index';
import { MaintenanceList } from './maintenance-panel';
import { MaintenanceRuler } from '@/features/monitoring/rulers/index';

/** The windows that are open or ahead, with the loading, failure and empty states around them. */
export function MaintenanceWindows({
  windows,
  loaded,
  failed,
  clock,
  services,
  reload,
  navigate,
}: {
  windows: Maintenance[];
  loaded: boolean;
  failed: boolean;
  clock: number;
  services: Service[];
  reload: () => void;
  navigate: (path: string) => void;
}) {
  const open = windows.filter((item) => item.startsAt <= clock && item.endsAt > clock);
  const ahead = windows.filter((item) => item.startsAt > clock);
  const nameOf = (id: number) => {
    const found = services.find((item) => item.id === id);
    if (!found) return t('maintview.unknownService');
    return (
      <Button
        type="button"
        variant="link"
        className="h-auto max-w-full p-0 whitespace-normal break-all text-foreground pointer-coarse:min-h-11"
        onClick={() => navigate(`/services/${id}`)}
      >
        {found.name}
      </Button>
    );
  };
  return (
    <>
      {failed && (
        <Alert variant="destructive">
          <AlertDescription className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span role="status">{t(loaded ? 'maintview.stale' : 'maint.loadError')}</span>
            <Button type="button" variant="link" size="sm" onClick={reload}>
              {t('status.retry')}
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {!loaded && !failed && <RowListSkeleton label={t('common.loading')} />}
      {loaded && open.length + ahead.length === 0 && (
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CalendarClock />
            </EmptyMedia>
            <EmptyTitle className="font-label text-xl">{t('maintview.none')}</EmptyTitle>
            <EmptyDescription>{t('maintview.noneHint')}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
      {loaded && open.length + ahead.length > 0 && (
        <MaintenanceRuler windows={windows} now={clock} services={services} navigate={navigate} />
      )}
      {(
        [
          ['maintview.now', open],
          ['maintview.next', ahead],
        ] as const
      ).map(
        ([title, items]) =>
          items.length > 0 && (
            <section key={title} aria-label={t(title)} className="flex flex-col gap-2">
              <h2 className="flex items-center gap-2 text-base">
                {t(title)}
                <span className="font-mono text-sm text-muted-foreground">{items.length}</span>
              </h2>
              <MaintenanceList windows={items} now={clock} onChanged={reload} nameOf={nameOf} />
            </section>
          ),
      )}
    </>
  );
}
