/** The overview: what is happening as a path, then the traffic, then who and how well. */
import { Link } from 'react-router';
import { LoadErrorAlert } from '@/components/load-error-alert';
import {
  AccessPoints,
  NetworkHero,
  SignalRuler,
  TopUsage,
  TrafficHighlight,
  useInternetTraffic,
} from '@/features/catalog/inventory/index';
import { NetworkSources, RouterPortsCards, SpeedStat } from '@/features/integrations/network/index';
import { FailureNotice } from '@/features/monitoring/impact/index';
import { NetworkIncidents, NetworkReferences } from '@/features/monitoring/network/index';
import { t } from '@/i18n';

export function NetworkOverview() {
  const traffic = useInternetTraffic();
  const references = (
    <>
      <NetworkReferences />
      <NetworkSources kind="speed" />
    </>
  );
  return (
    <>
      <NetworkHero speed={<SpeedStat />} />
      <FailureNotice />
      {traffic.found ? <TrafficHighlight {...traffic.found} /> : null}
      {traffic.failed ? (
        <LoadErrorAlert message={t('nettraffic.loadError')} onRetry={traffic.retry} />
      ) : null}
      {/* Without recorded traffic, the references and the speed tests lead. */}
      {traffic.none ? <div className="grid gap-4 lg:grid-cols-2">{references}</div> : null}
      {traffic.none && traffic.off ? (
        <p className="text-sm text-muted-foreground">
          <Link to="/network/traffic" className="underline underline-offset-4">
            {t('netdash.recordingHint')}
          </Link>
        </p>
      ) : null}
      <TopUsage />
      <SignalRuler />
      {/* Access points take the row alone when no router reports its ports. */}
      <div className="grid items-start gap-4 lg:grid-cols-2 lg:[&>:only-child]:col-span-2">
        <AccessPoints />
        <RouterPortsCards />
      </div>
      <section aria-label={t('netdash.more')} className="flex min-w-0 flex-col gap-4">
        {traffic.none ? null : references}
        <NetworkSources kind="controller" />
        <NetworkIncidents days={7} />
      </section>
    </>
  );
}
