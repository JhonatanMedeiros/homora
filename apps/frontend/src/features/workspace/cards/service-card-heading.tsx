import { HostAddress } from '@/components/host-address';
import { serviceIconTint } from '@/lib/icons';
import { ServiceIcon } from '@/components/service-icon';
import { ItemContent, ItemDescription, ItemMedia, ItemTitle } from '@homora/ui/item';
import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n/index';
import { HostLine } from './service-card-common';
import { handleServiceLaunch, repeatsName } from './service-card-utils';
import type { ServiceCardLayoutProps } from './service-card.types';

/** The icon, name and address of a tile, and its description when asked for. */
export function ServiceTileHeading({
  service,
  host,
  impact = 'none',
  dependencyNote,
  showDescription,
  view,
}: Pick<
  ServiceCardLayoutProps,
  'service' | 'host' | 'impact' | 'dependencyNote' | 'showDescription' | 'view'
>) {
  const isBlocked = view.blocked;
  return (
    <>
      <div className="flex w-full min-w-0 items-start gap-3">
        <ItemMedia
          variant="icon"
          aria-hidden="true"
          className={cn(
            'size-10 rounded-md bg-secondary text-lg font-semibold',
            view.state === 'available' && !isBlocked && 'bg-primary/15 text-accent-text',
            serviceIconTint(service.icon),
          )}
        >
          <ServiceIcon icon={service.icon} name={service.name} />
        </ItemMedia>
        <ItemContent className="min-w-0 gap-0.5">
          <ItemTitle className="w-full text-base">
            <a
              href={service.url}
              target={service.openTarget === 'same-tab' ? undefined : '_blank'}
              rel="noopener noreferrer"
              onClick={(event) => handleServiceLaunch(event, service.id, service.url)}
              className="truncate rounded-sm outline-none after:absolute after:inset-0 after:content-[''] focus-visible:ring-2 focus-visible:ring-ring"
            >
              {service.name}
              {service.openTarget !== 'same-tab' && (
                <span className="sr-only top-0 left-0">{t('card.opensNewTab')}</span>
              )}
            </a>
          </ItemTitle>
          <HostAddress url={service.url} />
          {host && <HostLine host={host} impact={impact} />}
          {dependencyNote && (
            <span className="truncate text-xs text-muted-foreground">{dependencyNote}</span>
          )}
        </ItemContent>
      </div>
      {service.description &&
        showDescription &&
        !repeatsName(service.name, service.description) && (
          <ItemDescription className="line-clamp-2">{service.description}</ItemDescription>
        )}
    </>
  );
}
