import { ServiceIcon } from '@/components/service-icon';
import { ServiceLinksMenu } from '@/components/service-links-menu';
import { StatusLight } from '@/components/status-light';
import { t } from '@/i18n/index';
import { handleServiceLaunch } from '@/lib/runtime-mode';
import { hostOf } from '@/lib/services';
import type { useHostMapServicePanel } from './use-host-map-service-panel';

type Panel = ReturnType<typeof useHostMapServicePanel>;

/** The service's icon, name, address and state at the top of its panel. */
export function HostMapServiceHeading({
  service,
  view,
}: {
  service: Panel['service'];
  view: Panel['view'];
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            className="grid size-10 shrink-0 place-items-center rounded-lg bg-secondary text-lg font-semibold"
          >
            <ServiceIcon icon={service.icon} name={service.name} />
          </span>
          <h4 className="text-base font-semibold break-words">{service.name}</h4>
        </div>
        <StatusLight state={view.state} blocked={view.blocked} label={view.label} />
      </div>
      <a
        href={service.url}
        target={service.openTarget === 'same-tab' ? undefined : '_blank'}
        rel="noopener noreferrer"
        onClick={(event) => handleServiceLaunch(event, service.id, service.url)}
        className="w-fit rounded-sm font-mono text-xs break-all text-muted-foreground underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {hostOf(service.url)}
        {service.openTarget !== 'same-tab' && (
          <span className="sr-only top-0 left-0">{t('card.opensNewTab')}</span>
        )}
      </a>
      <div className="-ml-2">
        <ServiceLinksMenu service={service} align="start" />
      </div>
    </div>
  );
}
