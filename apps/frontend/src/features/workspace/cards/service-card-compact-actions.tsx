import { Info } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { ServiceLinksMenu } from '@/components/service-links-menu';
import { t } from '@/i18n/index';
import type { ServiceCardLayoutProps } from './service-card.types';

/** The links menu and the button that opens the details, beside the name of a compact tile. */
export function CompactActions({
  service,
  onDetails,
}: Pick<ServiceCardLayoutProps, 'service' | 'onDetails'>) {
  return (
    <span className="relative z-10 flex shrink-0 items-center">
      <ServiceLinksMenu service={service} variant="icon" />
      {onDetails && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t('card.detailsFor', { name: service.name })}
          onClick={onDetails}
        >
          <Info />
        </Button>
      )}
    </span>
  );
}
