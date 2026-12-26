/** Where a person said the internet enters; nothing reports it, so nothing guesses it. */
import { networkTopologyRoutes } from '@homora/contracts';
import { DeviceArt } from '@/components/device-art';
import { ServiceIcon } from '@/components/service-icon';
import { DetailsSkeleton } from '@/components/skeletons';
import { StatCard } from '@/components/stat-card';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { nodePath } from '../topology/index';

export function RouterStat({ source }: { source: string | null }) {
  const topology = useApiQuery(
    networkTopologyRoutes.get,
    { query: { view: 'physical' } },
    { refetchInterval: 60_000 },
  );
  const { data, isError } = topology;
  if (!data && !isError)
    return (
      <DetailsSkeleton label={t('common.loading')} className="rounded-xl border bg-card p-3" />
    );
  const entry = data?.links.find((link) => link.kind === 'internet');
  const node = data?.nodes.find((item) => item.id === entry?.from);
  const detail = () => {
    if (!data) return t('netdash.router.unread');
    const said = node ? 'entry' : source ? 'source' : 'none';
    return [t(`netdash.router.${said}`), isError ? t('netdash.old') : '']
      .filter(Boolean)
      .join(' · ');
  };
  const name = node?.name ?? source;
  return (
    <StatCard
      art={
        node?.icon ? (
          <span className="grid size-10 place-items-center [&_img]:size-10 [&_svg]:size-10">
            <ServiceIcon icon={node.icon} name={node.name} />
          </span>
        ) : (
          <DeviceArt kind="router" className="size-12" />
        )
      }
      label={t('netdash.router')}
      to={node ? nodePath(node) : '/network/topology'}
      value={name ? <span className="font-sans text-base">{name}</span> : '—'}
    >
      {detail()}
    </StatCard>
  );
}
