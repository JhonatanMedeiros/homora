import { HostAddress } from '@/components/host-address';
import { Item, ItemContent, ItemTitle } from '@homora/ui/item';
import { t } from '@/i18n/index';
import {
  CardWidgets,
  HeartbeatCardIndicator,
} from '@/features/workspace/cards/service-card-content';
import { StatusLight } from '@/components/status-light';
import { UptimeMiniBar } from '@/features/monitoring/uptime/index';
import { cn } from '@homora/ui/lib/utils';
import {
  HostLine,
  ServiceCardIcon,
  StatusMeta,
} from '@/features/workspace/cards/service-card-common';
import { CompactActions } from '@/features/workspace/cards/service-card-compact-actions';
import {
  handleServiceLaunch,
  SERVICE_CARD_LI,
} from '@/features/workspace/cards/service-card-utils';
import type { ServiceCardLayoutProps } from '@/features/workspace/cards/service-card.types';

const noWidgets: NonNullable<ServiceCardLayoutProps['widgets']> = [];

/**
 * The dense default tile: icon, name, host, the state in words, a quiet bar of the period and the
 * latency. Everything else (history, incidents, tags, integration readouts) lives in the card
 * layout and on the detail page, so a lab of fifty services still fits on one screen.
 */
export function ServiceCardCompact({
  service,
  widgets = noWidgets,
  uptime,
  monitor,
  host = null,
  impact = 'none',
  dependencyNote,
  onDetails,
  view,
}: ServiceCardLayoutProps) {
  const isBlocked = view.blocked;
  return (
    <li id={`service-${service.id}`} className={SERVICE_CARD_LI}>
      <Item
        data-homora="service-card"
        data-layout="compact"
        variant="outline"
        size="sm"
        className={cn(
          'service-surface relative h-full w-full flex-col flex-nowrap items-stretch gap-2.5 bg-card hover:bg-accent/60 focus-within:bg-accent/60',
          view.state === 'available' &&
            !isBlocked &&
            'shadow-[inset_0_1px_0_color-mix(in_oklch,var(--primary)_16%,transparent)]',
          view.state === 'unavailable' && !isBlocked && 'border-destructive bg-destructive/10',
          view.degraded && !isBlocked && 'border-warning/60',
        )}
      >
        <div className="flex w-full min-w-0 items-center gap-2.5">
          <ServiceCardIcon
            service={service}
            available={view.state === 'available' && !isBlocked}
            className="size-9 text-base"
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
          </ItemContent>
          <CompactActions service={service} onDetails={onDetails} />
        </div>
        {host && impact !== 'none' && <HostLine host={host} impact={impact} />}
        {dependencyNote && (
          <span className="truncate text-xs text-muted-foreground">{dependencyNote}</span>
        )}
        <CardWidgets widgets={widgets} layout="list" />
        <HeartbeatCardIndicator serviceId={service.id} />
        {service.checkInsecure && (
          <span className="text-xs text-muted-foreground">{t('form.insecureTlsBadge')}</span>
        )}
        {view.note && (
          <p
            className={cn(
              'line-clamp-2 text-xs',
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
        <div className="flex min-w-0 items-center gap-2.5">
          <StatusLight
            state={view.state}
            blocked={isBlocked}
            label={view.label}
            className="shrink-0 text-xs"
          />
          <UptimeMiniBar summary={uptime} monitor={monitor} />
          <StatusMeta tag={view.tag} meta={view.meta} title={view.title} />
        </div>
      </Item>
    </li>
  );
}
