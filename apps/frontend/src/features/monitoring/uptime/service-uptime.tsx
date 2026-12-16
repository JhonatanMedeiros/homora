import { useId, useState } from 'react';
import type { MonitorSettings, Service, UptimeRange, UptimeSummary } from '@homora/shared';
import { ChevronDown } from 'lucide-react';
import { Link, useInRouterContext } from 'react-router';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n/index';
import { cn } from '@homora/ui/lib/utils';

import { UptimeBars } from './uptime-bars';
import { UptimeHeadline } from './uptime-headline';
import { UptimeDetails } from './uptime-details';

// The card and the details panel read the uptime parts from here, as one module.
export { UptimeBars, UptimePercent } from './uptime-bars';
export { UptimeDetails } from './uptime-details';
/** Percentage, latency line and bucket bar on the card; the toggle opens latency and the period selector. */
export function ServiceUptime({
  service,
  summary,
  range,
  onRangeChange,
  monitor,
  onDetails,
}: {
  service: Service;
  summary?: UptimeSummary;
  /** Opens the details drawer; without it the link goes to the full page. */
  onDetails?: () => void;
  range: UptimeRange;
  onRangeChange: (range: UptimeRange) => void;
  /** Alert settings of the service: bars slower than its limit read as degraded. */
  monitor?: MonitorSettings;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const inRouter = useInRouterContext();
  if (!summary) return null;
  const detailPath = `/services/${service.id}`;
  return (
    <div className="relative z-10 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <UptimeHeadline summary={summary} range={range} />
        {!onDetails && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="-my-1 -mr-2 shrink-0"
            aria-expanded={open}
            aria-controls={panelId}
            aria-label={t('uptime.toggleFor', { name: service.name })}
            onClick={() => setOpen((value) => !value)}
          >
            {t('uptime.toggle')}
            <ChevronDown
              aria-hidden="true"
              className={cn('transition-transform', open && 'rotate-180')}
            />
          </Button>
        )}
      </div>
      <UptimeBars summary={summary} monitor={monitor} axis={!onDetails} />
      <div className="flex justify-end text-xs">
        {onDetails ? (
          <Button
            variant="link"
            type="button"
            onClick={onDetails}
            aria-label={t('drawer.openFor', { name: service.name })}
            className="h-auto p-0 whitespace-normal font-normal text-accent-text hover:underline"
          >
            {t('card.details')} →
          </Button>
        ) : inRouter ? (
          <Link to={detailPath} className="text-accent-text hover:underline">
            {t('detail.link')} →
          </Link>
        ) : (
          <a href={detailPath} className="text-accent-text hover:underline">
            {t('detail.link')} →
          </a>
        )}
      </div>
      {!onDetails && open && (
        <UptimeDetails
          id={panelId}
          service={service}
          summary={summary}
          range={range}
          onRangeChange={onRangeChange}
        />
      )}
    </div>
  );
}
