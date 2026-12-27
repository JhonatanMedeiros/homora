/** A controller's own unresolved alerts, for a connection whose answer carries them. */
import { integrations } from '@homora/contracts';
import { StatCard } from '@/components/stat-card';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';

type Carried = { alerts?: { unresolved?: unknown; windowHours?: unknown } | null };

const carries = (data: unknown): data is Carried =>
  data !== null && typeof data === 'object' && 'alerts' in data;

/** Null when the connection could not read them: unknown, not zero. */
function alertsOf({ alerts }: Carried) {
  return typeof alerts?.unresolved === 'number' && typeof alerts.windowHours === 'number'
    ? { unresolved: alerts.unresolved, hours: alerts.windowHours }
    : null;
}

export function ControllerAlerts({ connectionId }: { connectionId: number }) {
  const { data, isError } = useApiQuery(
    integrations.data,
    { params: { id: connectionId } },
    { refetchInterval: 60_000 },
  );
  // A source without alerts has no figure; the summary below says when it does not answer.
  if (!carries(data?.data)) return null;
  const alerts = alertsOf(data.data);
  const window = alerts
    ? t('network.alerts.window', { hours: alerts.hours })
    : t('network.alerts.unread');
  return (
    <StatCard
      label={t('network.alerts')}
      dot={alerts && alerts.unresolved > 0 ? 'warning' : undefined}
      value={alerts ? alerts.unresolved : '—'}
    >
      {isError ? `${window} · ${t('network.sourceStale')}` : window}
    </StatCard>
  );
}
