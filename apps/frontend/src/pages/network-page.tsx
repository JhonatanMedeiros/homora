import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { Button } from '@homora/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@homora/ui/card';
import { cn } from '@homora/ui/lib/utils';
import { PageHeader } from '@/components/page-header';
import { NetworkSources } from '@/features/integrations/network/index';
import { NetworkIncidents, NetworkReferences } from '@/features/monitoring/network/index';
import { isNetworkSection, networkSections, type NetworkSection } from '@/features/shell/app-nav';
import { t } from '@/i18n';

/** A view that has no source yet says why, and points at what does exist. */
function Unavailable({ view, to }: { view: 'devices' | 'topology' | 'traffic'; to: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          {t(`network.${view}.title`)}
        </CardTitle>
        <CardDescription>{t(`network.${view}.hint`)}</CardDescription>
      </CardHeader>
      <CardContent>
        <Button asChild variant="outline" className="pointer-coarse:h-11">
          <Link to={to}>{t(`network.${view}.open`)}</Link>
        </Button>
      </CardContent>
    </Card>
  );
}

function View({ section, onOpenMap }: { section: NetworkSection; onOpenMap: () => void }) {
  if (section === 'devices') return <Unavailable view="devices" to="/inventory" />;
  if (section === 'traffic') return <Unavailable view="traffic" to="/network/internet" />;
  if (section === 'topology')
    return (
      <Card>
        <CardHeader>
          <CardTitle role="heading" aria-level={2}>
            {t('network.topology.title')}
          </CardTitle>
          <CardDescription>{t('network.topology.hint')}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" className="pointer-coarse:h-11" onClick={onOpenMap}>
            {t('network.topology.open')}
          </Button>
        </CardContent>
      </Card>
    );
  if (section === 'internet')
    return (
      <>
        <NetworkReferences />
        <NetworkSources kind="speed" />
      </>
    );
  if (section === 'wifi')
    return (
      <>
        <p className="text-sm text-muted-foreground">{t('network.wifiLimit')}</p>
        <NetworkSources kind="controller" />
      </>
    );
  if (section === 'events') return <NetworkIncidents days={30} />;
  return (
    <>
      <NetworkReferences />
      <NetworkSources kind="controller" />
      <NetworkSources kind="speed" />
      <NetworkIncidents days={7} />
    </>
  );
}

export function NetworkPage({ section, onOpenMap }: { section?: string; onOpenMap: () => void }) {
  const active = section && isNetworkSection(section) ? section : 'overview';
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
      <View section={active} onOpenMap={onOpenMap} />
    </section>
  );
}
