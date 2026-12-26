/** Internet, router and devices as three stops joined by what is measured between them. */
import { InternetStat } from '@/features/monitoring/network/index';
import { isWan } from '../traffic/index';
import { DevicesStat } from './device-stats';
import { RouterStat } from './router-stat';
import { useInternetTraffic } from './use-internet-traffic';
import { DevicesPipe, WanPipe } from './wan-pipe';

export function NetworkPath() {
  const { found, none, failed } = useInternetTraffic();
  const wan = found && isWan(found.device) ? found : null;
  return (
    <div className="grid min-w-0 items-start gap-1 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1fr)] md:gap-2">
      <InternetStat />
      <div className="self-center">
        <WanPipe found={wan} unread={!found && !none} failed={failed} />
      </div>
      <RouterStat source={found?.source.name ?? null} />
      <div className="self-center">
        <DevicesPipe />
      </div>
      <DevicesStat />
    </div>
  );
}
