import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { cn } from '@homora/ui/lib/utils';
import { PageHeader } from '@/components/page-header';
import {
  DevicesView,
  NetworkEventsView,
  TopConsumers,
  TopologyView,
  TrafficView,
  WifiView,
} from '@/features/catalog/inventory/index';
import { NetworkSources, SpeedtestHistorySection } from '@/features/integrations/network/index';
import { FailureImpactCard } from '@/features/monitoring/impact/index';
import { NetworkIncidents, NetworkReferences } from '@/features/monitoring/network/index';
import { isNetworkSection, networkSections, type NetworkSection } from '@/features/shell/app-nav';
import { t } from '@/i18n';

type ViewProps = { section: NetworkSection; deviceUid?: string; onOpenMap: () => void };

function View({ section, deviceUid, onOpenMap }: ViewProps) {
  if (section === 'devices') return <DevicesView uid={deviceUid} />;
  if (section === 'traffic')
    return (
      <>
        <TrafficView />
        <TopConsumers />
      </>
    );
  if (section === 'topology') return <TopologyView onOpenMap={onOpenMap} />;
  if (section === 'internet')
    return (
      <>
        <NetworkReferences />
        <NetworkSources kind="speed" />
        <SpeedtestHistorySection />
      </>
    );
  if (section === 'wifi')
    return (
      <>
        <NetworkSources kind="controller" />
        <WifiView />
      </>
    );
  if (section === 'events') return <NetworkEventsView />;
  return (
    <>
      <NetworkReferences />
      <NetworkSources kind="controller" />
      <NetworkSources kind="speed" />
      <FailureImpactCard />
      <NetworkIncidents days={7} />
    </>
  );
}

type Props = { section?: string; deviceUid?: string; onOpenMap: () => void };

export function NetworkPage({ section, deviceUid, onOpenMap }: Props) {
  const fromPath = section && isNetworkSection(section) ? section : 'overview';
  const active = deviceUid ? 'devices' : fromPath;
  // On a phone the later tabs start off screen.
  const tabs = useRef<HTMLUListElement>(null);
  useEffect(() => {
    tabs.current
      ?.querySelector(`[data-section="${active}"]`)
      ?.scrollIntoView?.({ inline: 'nearest', block: 'nearest' });
  }, [active]);
  return (
    <section aria-label={t('network.title')} className="flex min-w-0 flex-col gap-6">
      <PageHeader title={t('network.title')} description={t('network.description')} />
      <nav aria-label={t('network.sections')} className="min-w-0 border-b">
        <ul ref={tabs} className="m-0 flex list-none gap-1 overflow-x-auto p-0">
          {networkSections.map((item) => (
            <li key={item} data-section={item} className="shrink-0">
              <Link
                to={item === 'overview' ? '/network' : `/network/${item}`}
                aria-current={active === item ? 'page' : undefined}
                className={cn(
                  'flex min-h-11 items-center border-b-2 border-transparent px-3 text-sm font-medium whitespace-nowrap text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
                  active === item && 'border-primary text-foreground',
                )}
              >
                {t(`network.tab.${item}`)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <View section={active} deviceUid={deviceUid} onOpenMap={onOpenMap} />
    </section>
  );
}
