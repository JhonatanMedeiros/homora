import type { Service } from '@homora/shared';
import { Pencil } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { ServiceIcon } from '@/components/service-icon';
import { ServiceLinksMenu } from '@/components/service-links-menu';
import { StatusLight } from '@/components/status-light';
import { t } from '@/i18n/index';
import { handleServiceLaunch } from '@/lib/runtime-mode';
import { hostOf, type ServiceStatus } from '@/lib/services';
import { describeStatus } from '@/lib/status-text';
import type { Impact } from '../hosts';

const IMPACT_TEXT = {
  'host-offline': 'hosts.impact.hostOffline',
  'guest-stopped': 'hosts.impact.guestStopped',
  'service-down': 'hosts.impact.serviceDown',
  unknown: 'hosts.impact.unknown',
} as const;

/** One service under its host: where it lives, its state, what an outage would reach. */
export function ServiceRow({
  service,
  status,
  blocked,
  impact,
  note,
  page,
  onEdit,
}: {
  page?: string;
  service: Service;
  status?: ServiceStatus;
  blocked: boolean;
  impact: Impact;
  note?: string;
  onEdit?: (service: Service) => void;
}) {
  const view = describeStatus(status, blocked);
  return (
    <li className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 py-1.5">
      <span
        aria-hidden="true"
        className="grid size-8 shrink-0 place-items-center rounded-md bg-secondary text-sm font-semibold"
      >
        <ServiceIcon icon={service.icon} name={service.name} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <a
          href={service.url}
          target={service.openTarget === 'same-tab' ? undefined : '_blank'}
          rel="noopener noreferrer"
          onClick={(event) => handleServiceLaunch(event, service.id, service.url)}
          className="truncate rounded-sm text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {service.name}
          {service.openTarget !== 'same-tab' && (
            <span className="sr-only top-0 left-0">{t('card.opensNewTab')}</span>
          )}
        </a>
        <span className="truncate font-mono text-xs text-muted-foreground">
          {page ? `${page} · ` : ''}
          {hostOf(service.url)}
        </span>
        {note && <span className="text-xs text-muted-foreground">{note}</span>}
        {impact in IMPACT_TEXT && (
          <span className="text-xs font-semibold text-destructive">
            {t(IMPACT_TEXT[impact as keyof typeof IMPACT_TEXT])}
          </span>
        )}
      </span>
      {view.meta && (
        <span className="font-mono text-xs text-muted-foreground tabular-nums">{view.meta}</span>
      )}
      <StatusLight state={view.state} blocked={view.blocked} label={view.label} />
      <ServiceLinksMenu service={service} variant="icon" />
      {onEdit && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="pointer-coarse:size-11"
          aria-label={t('hosts.view.edit', { name: service.name })}
          title={t('hosts.view.edit', { name: service.name })}
          onClick={() => onEdit(service)}
        >
          <Pencil />
        </Button>
      )}
    </li>
  );
}
