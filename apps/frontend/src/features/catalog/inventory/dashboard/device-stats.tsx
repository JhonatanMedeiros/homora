/** How many devices answer now and which need a look, from the same list the Devices view shows. */
import { networkDeviceRoutes, networkImpactRoutes } from '@homora/contracts';
import { DetailsSkeleton } from '@/components/skeletons';
import { StatCard } from '@/components/stat-card';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';

const NAMED = 2;

const loading = () => (
  <DetailsSkeleton label={t('common.loading')} className="rounded-xl border bg-card p-3" />
);

const useDevices = () =>
  useApiQuery(networkDeviceRoutes.list, { query: {} }, { refetchInterval: 30_000 });

export function DevicesStat() {
  const { data, isError } = useDevices();
  const registered = data?.registered ?? 0;
  if (!data && !isError) return loading();
  const detail = () => {
    if (!data) return t('netdev.loadError');
    if (registered === 0) return t('netdash.noDevices');
    const { online, onlineWifi, onlineWired, observed, all } = data.counts;
    // Virtual links, and ones nobody informed, are online too: the parts add up to the figure.
    const other = online - onlineWifi - onlineWired;
    return [
      observed > 0
        ? t('netdash.onlineBy', { wifi: onlineWifi, wired: onlineWired })
        : t('netdash.noReading'),
      other > 0 ? t('netdash.onlineOther', { count: other }) : '',
      observed > 0 && all > observed ? t('netdash.unobserved', { count: all - observed }) : '',
      isError ? t('netdash.old') : '',
    ]
      .filter(Boolean)
      .join(' · ');
  };
  return (
    <StatCard
      label={t('netdash.devicesNow')}
      to="/network/devices?state=online"
      value={
        data && data.counts.observed > 0 ? (
          <>
            {data.counts.online}{' '}
            <span className="text-sm font-normal text-muted-foreground">
              {t('netdash.of', { total: data.counts.all })}
            </span>
          </>
        ) : (
          '—'
        )
      }
    >
      {detail()}
    </StatCard>
  );
}

export function AttentionStat() {
  const { data, isError } = useDevices();
  const impact = useApiQuery(networkImpactRoutes.get, { query: {} }, { refetchInterval: 60_000 });
  const devices = data?.counts.attention ?? 0;
  const unconfirmed = impact.data?.unconfirmed ?? 0;
  const failing = (impact.data?.failing ?? 0) - unconfirmed;
  const offline = data?.attention.some((item) => item.reasons.includes('offline'));
  const names = data?.attention.slice(0, NAMED).map((item) => item.name) ?? [];
  if (!data && !isError) return loading();
  const detail = () => {
    if (!data) return t('netdev.loadError');
    const shown = names.join(', ') + (devices > NAMED ? ` +${devices - NAMED}` : '');
    return (
      [
        shown,
        failing > 0 ? t('netdash.failingChecks', { count: failing }) : '',
        unconfirmed > 0 ? t('netdash.unconfirmedChecks', { count: unconfirmed }) : '',
        isError || impact.isError ? t('netdash.old') : '',
      ]
        .filter(Boolean)
        .join(' · ') || t(data.counts.observed > 0 ? 'netdash.nothingKnown' : 'netdash.noReading')
    );
  };
  return (
    <StatCard
      label={t('netdash.attention')}
      to="/network/devices?attention=1"
      dot={offline || failing > 0 ? 'destructive' : devices > 0 ? 'warning' : undefined}
      value={
        data && (devices > 0 || data.counts.observed > 0) ? (
          <>
            {devices}{' '}
            <span className="text-sm font-normal text-muted-foreground">
              {t('netdash.devicesUnit', { count: devices })}
            </span>
          </>
        ) : (
          '—'
        )
      }
    >
      {detail()}
    </StatCard>
  );
}
