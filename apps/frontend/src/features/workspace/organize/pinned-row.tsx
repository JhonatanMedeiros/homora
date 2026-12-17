import { cn } from '@homora/ui/lib/utils';
import { Button } from '@homora/ui/button';
import { Info, Star } from 'lucide-react';
import type { Service } from '@homora/shared';
import { serviceIconTint } from '@/lib/icons';
import { ServiceIcon } from '@/components/service-icon';
import { StatusLight } from '@/components/status-light';
import { handleServiceLaunch } from '@/lib/runtime-mode';
import { describeStatus } from '@/lib/status-text';
import type { ServiceStatus } from '@/lib/services';
import { t } from '@/i18n/index';

type Props = {
  services: Service[];
  statuses: Record<number, ServiceStatus>;
  blockedIds: Set<number>;
  onDetails: (service: Service) => void;
};

/**
 * Favorites as a quick launcher above the groups. Opening a service stays one click: the name is
 * the link, and the state is always written next to its light.
 */
export function PinnedRow({ services, statuses, blockedIds, onDetails }: Props) {
  if (services.length === 0) return null;
  return (
    <section aria-label={t('pinned.title')} data-homora="pinned" className="flex flex-col gap-2">
      <h2 className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Star aria-hidden="true" className="size-3.5" />
        {t('pinned.title')}
      </h2>
      <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-[repeat(auto-fill,minmax(11rem,1fr))]">
        {services.map((service) => {
          const view = describeStatus(statuses[service.id], blockedIds.has(service.id), {
            checkType: service.checkType,
          });
          return (
            <li
              key={service.id}
              className="relative flex min-w-0 items-center gap-1 rounded-lg border bg-card py-1.5 pr-1 pl-2 transition-colors hover:bg-accent focus-within:bg-accent motion-reduce:transition-none sm:gap-2"
            >
              <span
                aria-hidden="true"
                className={cn(
                  'grid size-6 shrink-0 place-items-center rounded-md bg-secondary text-xs sm:size-9 [&_img]:size-4 sm:[&_img]:size-6',
                  serviceIconTint(service.icon),
                )}
              >
                <ServiceIcon icon={service.icon} name={service.name} />
              </span>
              <div className="flex min-w-0 flex-1 flex-col">
                <a
                  href={service.url}
                  target={service.openTarget === 'same-tab' ? undefined : '_blank'}
                  rel="noopener noreferrer"
                  onClick={(event) => handleServiceLaunch(event, service.id, service.url)}
                  className="truncate text-sm font-medium outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-ring"
                >
                  {service.name}
                  {service.openTarget !== 'same-tab' && (
                    <span className="sr-only top-0 left-0">{t('card.opensNewTab')}</span>
                  )}
                </a>
                <StatusLight
                  state={view.state}
                  blocked={view.blocked}
                  label={view.label}
                  className="text-xs"
                />
              </div>
              <Button
                variant="ghost"
                size="icon-sm"
                type="button"
                onClick={() => onDetails(service)}
                aria-label={t('card.detailsFor', { name: service.name })}
                className="relative shrink-0 pointer-coarse:size-11"
              >
                <Info />
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
