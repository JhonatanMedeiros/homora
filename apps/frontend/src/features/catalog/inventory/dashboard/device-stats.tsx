/** How many devices answer now and which need a look, from the same list the Devices view shows. */
import { Link } from 'react-router';
import { networkDeviceRoutes, networkImpactRoutes } from '@homora/contracts';
import { cn } from '@homora/ui/lib/utils';
import { DetailsSkeleton } from '@/components/skeletons';
import { DeviceArt } from '@/components/device-art';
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
      art={<DeviceArt kind="laptop" className="size-12" />}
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

const DOTS = { destructive: 'bg-destructive', warning: 'bg-warning' } as const;

/** The records that ask for a look and the checks that fail, in one line under the headline. */
export function AttentionLine() {
  const { data, isError } = useDevices();
  const impact = useApiQuery(networkImpactRoutes.get, { query: {} }, { refetchInterval: 60_000 });
  const devices = data?.counts.attention ?? 0;
  const unconfirmed = impact.data?.unconfirmed ?? 0;
  const failing = (impact.data?.failing ?? 0) - unconfirmed;
  const offline = data?.attention.some((item) => item.reasons.includes('offline'));
  const names = data?.attention.slice(0, NAMED).map((item) => item.name) ?? [];
  if (!data && !isError)
    return <DetailsSkeleton label={t('common.loading')} className="max-w-xs" />;
  const detail = () => {
    if (!data) return t('netdev.loadError');
    const shown = names.join(', ') + (devices > NAMED ? ` +${devices - NAMED}` : '');
    return (
      [
        devices > 0
          ? `${t('netdash.attention')}: ${devices} ${t('netdash.devicesUnit', { count: devices })}`
          : '',
        shown,
        failing > 0 ? t('netdash.failingChecks', { count: failing }) : '',
        unconfirmed > 0 ? t('netdash.unconfirmedChecks', { count: unconfirmed }) : '',
        isError || impact.isError ? t('netdash.old') : '',
      ]
        .filter(Boolean)
        .join(' · ') || t(data.counts.observed > 0 ? 'netdash.nothingKnown' : 'netdash.noReading')
    );
  };
  const dot = offline || failing > 0 ? 'destructive' : devices > 0 ? 'warning' : null;
  return (
    <p className="m-0 flex items-start gap-2 text-sm text-muted-foreground">
      {dot ? (
        <span aria-hidden="true" className={cn('mt-1.5 size-2 shrink-0 rounded-full', DOTS[dot])} />
      ) : null}
      {devices > 0 ? (
        <Link
          to="/network/devices?attention=1"
          className="min-w-0 rounded-sm break-words underline underline-offset-4 pointer-coarse:py-2"
        >
          {detail()}
        </Link>
      ) : (
        <span className="min-w-0 break-words">{detail()}</span>
      )}
    </p>
  );
}
