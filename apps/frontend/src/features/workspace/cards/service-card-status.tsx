import { Item } from '@homora/ui/item';
import { cn } from '@homora/ui/lib/utils';
import { StatusLight } from '@/components/status-light';
import { t } from '@/i18n/index';
import { ServiceCardIcon } from './service-card-common';
import { CompactActions } from './service-card-compact-actions';
import { SERVICE_CARD_LI } from './service-card-utils';
import type { ServiceCardLayoutProps } from './service-card.types';
import { ServiceLink } from '../service-link';

/**
 * A cell of the status grid: icon, name and the state in words. Exceptions also get a border, so
 * they stand out before they are read.
 */
export function ServiceCardStatusCell({ service, onDetails, stale, view }: ServiceCardLayoutProps) {
  const down = view.state === 'unavailable' && !view.blocked;
  return (
    <li id={`service-${service.id}`} className={SERVICE_CARD_LI}>
      <Item
        data-homora="service-card"
        data-layout="grid"
        variant="outline"
        size="sm"
        className={cn(
          'service-surface relative h-full w-full flex-nowrap items-center gap-2 bg-card p-2 hover:bg-accent/60 focus-within:bg-accent/60',
          down && 'border-2 border-destructive bg-destructive/10',
          view.degraded && !view.blocked && 'border-2 border-warning',
          view.state === 'maintenance' && 'border-dashed border-info',
        )}
      >
        <ServiceCardIcon
          service={service}
          available={view.state === 'available' && !view.blocked}
          className="size-8 text-sm"
        />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <ServiceLink
            service={service}
            className="line-clamp-2 text-sm leading-tight font-medium break-words after:absolute after:inset-0 after:content-['']"
          />
          <span className="flex min-w-0 flex-wrap items-center gap-x-1.5">
            <StatusLight
              state={view.state}
              blocked={view.blocked}
              label={view.label}
              className="text-xs whitespace-normal"
            />
            {stale && <span className="text-xs text-muted-foreground">{t('layout.stale')}</span>}
          </span>
        </span>
        <CompactActions service={service} onDetails={onDetails} />
      </Item>
    </li>
  );
}
