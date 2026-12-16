import { HostAddress } from '@/components/host-address';
import { Item, ItemContent, ItemTitle } from '@homora/ui/item';
import { t } from '@/i18n/index';
import {
  CardWidgets,
  HeartbeatCardIndicator,
} from '@/features/workspace/cards/service-card-content';
import { ResourceLine } from '@/features/integrations/resource-line';
import { cn } from '@homora/ui/lib/utils';
import { HostLine, ServiceCardIcon } from '@/features/workspace/cards/service-card-common';
import { ListStatus } from '@/features/workspace/cards/service-card-list-status';
import { ServiceLinksMenu } from '@/components/service-links-menu';
import {
  handleServiceLaunch,
  SERVICE_CARD_LI,
} from '@/features/workspace/cards/service-card-utils';
import type { ServiceCardLayoutProps } from '@/features/workspace/cards/service-card.types';

const noWidgets: NonNullable<ServiceCardLayoutProps['widgets']> = [];
const ignoreResource: NonNullable<ServiceCardLayoutProps['onResource']> = () => {};

export function ServiceCardList({
  service,
  widgets = noWidgets,
  resourceLink,
  onResource = ignoreResource,
  uptime,
  host = null,
  impact = 'none',
  dependencyNote,
  view,
}: ServiceCardLayoutProps) {
  const isBlocked = view.blocked;
  return (
    <li id={`service-${service.id}`} className={SERVICE_CARD_LI}>
      <Item
        data-homora="service-card"
        data-layout="list"
        variant="outline"
        size="sm"
        className={cn(
          'service-surface relative h-full w-full flex-row flex-wrap items-center gap-x-3 gap-y-2 bg-card px-3 py-2 hover:bg-accent/60 focus-within:bg-accent/60',
          view.state === 'available' &&
            !isBlocked &&
            'shadow-[inset_0_1px_0_color-mix(in_oklch,var(--primary)_16%,transparent)]',
          view.state === 'unavailable' && !isBlocked && 'border-destructive bg-destructive/10',
          view.degraded && !isBlocked && 'border-warning/60',
        )}
      >
        <ServiceCardIcon
          service={service}
          available={view.state === 'available' && !isBlocked}
          className="size-8 text-sm"
        />
        <ItemContent className="min-w-0 gap-0">
          <ItemTitle className="w-full text-sm">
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
          <CardWidgets widgets={widgets} layout="list" />
          <HeartbeatCardIndicator serviceId={service.id} />
          {service.checkInsecure && (
            <span className="text-xs text-muted-foreground">{t('form.insecureTlsBadge')}</span>
          )}
        </ItemContent>
        <ListStatus view={view} uptime={uptime} />
        <span className="relative z-10 shrink-0 empty:hidden">
          <ServiceLinksMenu service={service} variant="icon" />
        </span>
        {view.note && (
          <p
            className={cn(
              'basis-full pl-11 text-xs',
              view.failing
                ? 'text-destructive'
                : view.degraded
                  ? 'text-warning'
                  : 'text-muted-foreground',
            )}
          >
            {view.note}
          </p>
        )}
        {resourceLink && (
          <div className="basis-full pl-11">
            <ResourceLine info={resourceLink} onOpen={onResource} />
          </div>
        )}
      </Item>
    </li>
  );
}
