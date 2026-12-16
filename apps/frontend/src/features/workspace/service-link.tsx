import type { Service } from '@homora/shared';
import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n';

/** The service's name as the link that opens it. */
export function ServiceLink({ service, className }: { service: Service; className?: string }) {
  return (
    <a
      href={service.url}
      target={service.openTarget === 'same-tab' ? undefined : '_blank'}
      rel="noopener noreferrer"
      title={service.name}
      className={cn(
        'rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring',
        className,
      )}
    >
      {service.name}
      {service.openTarget !== 'same-tab' && (
        <span className="sr-only top-0 left-0">{t('card.opensNewTab')}</span>
      )}
    </a>
  );
}
