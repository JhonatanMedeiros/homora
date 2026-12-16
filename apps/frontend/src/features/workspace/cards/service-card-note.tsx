import { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { cn } from '@homora/ui/lib/utils';
import { ServiceFailureDetails } from '@/features/monitoring/service-failure-details';
import { t } from '@/i18n/index';
import type { ServiceCardLayoutProps } from './service-card.types';

/** What the check last said, and for a failure the details folded under it. */
export function ServiceTileNote({
  service,
  status,
  onEdit,
  view,
}: Pick<ServiceCardLayoutProps, 'service' | 'status' | 'onEdit' | 'view'>) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const detailsId = useId();
  return (
    <>
      {view.note && (
        <div className="relative z-10 -mb-1 flex items-center justify-between gap-2">
          <p
            className={cn(
              'min-w-0 text-sm',
              view.failing
                ? 'text-destructive'
                : view.degraded
                  ? 'text-warning'
                  : 'text-muted-foreground',
            )}
          >
            {view.note}
          </p>
          {view.failing && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="-my-1 -mr-2 shrink-0"
              aria-expanded={detailsOpen}
              aria-controls={detailsId}
              aria-label={t('card.detailsFor', { name: service.name })}
              onClick={() => setDetailsOpen((open) => !open)}
            >
              {t('card.details')}
              <ChevronDown
                aria-hidden="true"
                className={cn('transition-transform', detailsOpen && 'rotate-180')}
              />
            </Button>
          )}
        </div>
      )}
      {view.failing && detailsOpen && status && (
        <ServiceFailureDetails id={detailsId} service={service} status={status} onEdit={onEdit} />
      )}
    </>
  );
}
