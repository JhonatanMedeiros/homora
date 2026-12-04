import { t } from '@/i18n';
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
  return (
    <span className="truncate text-xs text-muted-foreground">
      {hostText(host)}
      {key && (
        <>
          {' · '}
          <strong
            className={impact === 'unknown' ? 'font-medium' : 'font-semibold text-destructive'}
          >
            {t(key)}
          </strong>
        </>
      )}
    </span>
  );
}
