import { Item } from '@homora/ui/item';
import { t } from '@/i18n/index';
import {
  CardWidgets,
  HeartbeatCardIndicator,
} from '@/features/workspace/cards/service-card-content';
import { ResourceLine } from '@/features/integrations/resource-line';
import { ServiceUptime } from '@/features/monitoring/service-uptime';
import { cn } from '@homora/ui/lib/utils';
import { SERVICE_CARD_LI } from '@/features/workspace/cards/service-card-utils';
import { ServiceTileFooter } from '@/features/workspace/cards/service-card-footer';
import { ServiceTileHeading } from '@/features/workspace/cards/service-card-heading';
import { ServiceTileNote } from '@/features/workspace/cards/service-card-note';
import type { ServiceCardLayoutProps } from '@/features/workspace/cards/service-card.types';

const noWidgets: NonNullable<ServiceCardLayoutProps['widgets']> = [];
const ignoreResource: NonNullable<ServiceCardLayoutProps['onResource']> = () => {};
const noTags: NonNullable<ServiceCardLayoutProps['tags']> = [];
const ignoreUptimeRange: NonNullable<ServiceCardLayoutProps['onUptimeRangeChange']> = () => {};

export function ServiceCardTile({
  service,
  status,
  widgets = noWidgets,
  resourceLink,
  onResource = ignoreResource,
  uptime,
  monitor,
  tags = noTags,
  onTag,
  uptimeRange = '24h',
  onUptimeRangeChange = ignoreUptimeRange,
  host = null,
  impact = 'none',
  dependencyNote,
  showDescription,
  onDetails,
  onEdit,
  view,
}: ServiceCardLayoutProps) {
  const isBlocked = view.blocked;
  return (
    <li id={`service-${service.id}`} className={SERVICE_CARD_LI}>
      <Item
        data-homora="service-card"
        variant="outline"
        className={cn(
          'service-surface relative h-full w-full flex-col flex-nowrap items-stretch gap-3 bg-card hover:bg-accent/60 focus-within:bg-accent/60',
          view.state === 'available' &&
            !isBlocked &&
            'shadow-[inset_0_1px_0_color-mix(in_oklch,var(--primary)_16%,transparent)]',
          view.state === 'unavailable' &&
            !isBlocked &&
            'border-destructive bg-destructive/10 ring-1 ring-destructive',
          view.degraded && !isBlocked && 'border-warning/60 ring-1 ring-warning/40',
        )}
      >
        {service.checkInsecure && (
          <span className="text-xs text-muted-foreground">{t('form.insecureTlsBadge')}</span>
        )}
        <ServiceTileHeading
          service={service}
          host={host}
          impact={impact}
          dependencyNote={dependencyNote}
          showDescription={showDescription}
          view={view}
        />
        <CardWidgets widgets={widgets} />
        <HeartbeatCardIndicator serviceId={service.id} />
        {resourceLink && <ResourceLine info={resourceLink} onOpen={onResource} />}
        <ServiceTileNote service={service} status={status} onEdit={onEdit} view={view} />
        <ServiceUptime
          service={service}
          summary={uptime}
          range={uptimeRange}
          onRangeChange={onUptimeRangeChange}
          monitor={monitor}
          onDetails={onDetails}
        />
        {tags.length > 0 && (
          <ul aria-label={t('form.tags')} className="m-0 flex list-none flex-wrap gap-1.5 p-0">
            {tags.map((tag) => (
              <li key={tag}>
                {onTag ? (
                  <button
                    type="button"
                    onClick={() => onTag(tag)}
                    className="rounded-full border px-2 py-0.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground pointer-coarse:py-1.5"
                  >
                    {tag}
                  </button>
                ) : (
                  <span className="rounded-full border px-2 py-0.5 text-xs text-muted-foreground">
                    {tag}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
        <ServiceTileFooter service={service} view={view} />
      </Item>
    </li>
  );
}
