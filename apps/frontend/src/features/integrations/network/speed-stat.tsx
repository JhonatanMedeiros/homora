/** The latest test of the first speed-test connection, which is not the traffic of now. */
import { integrations, type Connection } from '@homora/contracts';
import { DetailsSkeleton } from '@/components/skeletons';
import { StatCard } from '@/components/stat-card';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { useCapableConnections } from './capable-connections';
import { testedAt } from './tested-at';

const text = (data: unknown, key: 'download' | 'upload' | 'ping') => {
  const value = data && typeof data === 'object' ? (data as Record<string, unknown>)[key] : null;
  return typeof value === 'string' || typeof value === 'number' ? String(value) : null;
};

const loading = () => (
  <DetailsSkeleton label={t('common.loading')} className="rounded-xl border bg-card p-3" />
);

function Latest({ connection }: { connection: Connection }) {
  const { data, isError } = useApiQuery(
    integrations.data,
    { params: { id: connection.id } },
    { refetchInterval: 60_000 },
  );
  const download = text(data?.data, 'download');
  const upload = text(data?.data, 'upload');
  const ping = text(data?.data, 'ping');
  if (!data && !isError) return loading();
  const detail = data
    ? [
        testedAt(data.data),
        ping === null ? '' : t('network.speed.ping', { ping }),
        connection.name,
        isError ? t('network.sourceStale') : '',
      ]
        .filter(Boolean)
        .join(' · ')
    : t('network.sourceFailed');
  return (
    <StatCard
      label={t('network.speed')}
      to="/network/internet"
      value={
        download === null && upload === null ? (
          '—'
        ) : (
          <span className="flex flex-wrap gap-x-2 text-base">
            <span>↓ {download ?? '—'}</span>
            <span>↑ {upload ?? '—'}</span>
          </span>
        )
      }
    >
      {detail}
    </StatCard>
  );
}

export function SpeedStat() {
  const { connections, isError } = useCapableConnections('speedtest-results');
  const [first] = connections ?? [];
  if (first) return <Latest connection={first} />;
  if (!connections && !isError) return loading();
  return (
    <StatCard label={t('network.speed')} to="/network/internet" value="—">
      {t(connections ? 'network.speed.none' : 'network.connectionsFailed')}
    </StatCard>
  );
}
