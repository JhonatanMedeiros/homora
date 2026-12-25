/** The overview: the figures first, then the traffic, then what to look at. */
import { Link } from 'react-router';
import { LoadErrorAlert } from '@/components/load-error-alert';
import {
  AccessPoints,
  AttentionStat,
  DevicesStat,
  TopUsage,
  TrafficHighlight,
  useInternetTraffic,
} from '@/features/catalog/inventory/index';
import { NetworkSources, SpeedStat } from '@/features/integrations/network/index';
import { FailureNotice } from '@/features/monitoring/impact/index';
import {
  InternetStat,
  NetworkIncidents,
  NetworkReferences,
} from '@/features/monitoring/network/index';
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
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <InternetStat />
        <DevicesStat />
        <SpeedStat />
        <AttentionStat />
      </div>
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
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        {/* On a phone a failure comes before the ranking. */}
        <div className="order-last min-w-0 lg:order-first">
          <TopUsage />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <FailureNotice />
          <AccessPoints />
        </div>
      </div>
      <section aria-label={t('netdash.more')} className="flex min-w-0 flex-col gap-4">
        {traffic.none ? null : references}
        <NetworkSources kind="controller" />
        <NetworkIncidents days={7} />
      </section>
    </>
  );
}
