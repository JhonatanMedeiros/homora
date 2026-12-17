import type { Service } from '@homora/shared';
import { ItemMedia } from '@homora/ui/item';
import { cn } from '@homora/ui/lib/utils';
import { serviceIconTint } from '@/lib/icons';
import { ServiceIcon } from '@/components/service-icon';
import { t } from '@/i18n/index';
import type { HostLabel, Impact } from '@/features/topology/hosts';

export { StatusMeta } from '@/components/status-meta';

/** Where a card runs; text only, so it never depends on color. */
function hostText(host: HostLabel) {
  if (host.kind === 'found')
    return `${t('hosts.runsOn')} ${host.guest.name || host.guest.vmid} · ${t('hosts.on', { node: host.guest.node })}`;
  return host.kind === 'missing' ? t('hosts.notFound') : t('hosts.unavailable');
}

const IMPACT_TEXT = {
  'host-offline': 'hosts.impact.hostOffline',
  'guest-stopped': 'hosts.impact.guestStopped',
  'service-down': 'hosts.impact.serviceDown',
  unknown: 'hosts.impact.unknown',
} as const;

export function HostLine({ host, impact }: { host: HostLabel; impact: Impact }) {
  const key = impact in IMPACT_TEXT ? IMPACT_TEXT[impact as keyof typeof IMPACT_TEXT] : null;
  if (!key) return <span className="truncate text-xs text-muted-foreground">{hostText(host)}</span>;
  return (
    <span className="flex min-w-0 flex-col gap-0.5 text-xs text-muted-foreground">
      <span className="truncate">{hostText(host)}</span>
      <strong className={impact === 'unknown' ? 'font-medium' : 'font-semibold text-destructive'}>
        {t(key)}
      </strong>
    </span>
  );
}

/** The service's icon in a square that is tinted while it is available. */
export function ServiceCardIcon({
  service,
  available,
  className,
}: {
  service: Service;
  available: boolean;
  className: string;
}) {
  return (
    <ItemMedia
      variant="icon"
      aria-hidden="true"
      className={cn(
        'rounded-md bg-secondary font-semibold',
        className,
        available && 'bg-primary/15 text-accent-text',
        serviceIconTint(service.icon),
      )}
    >
      <ServiceIcon icon={service.icon} name={service.name} />
    </ItemMedia>
  );
}
