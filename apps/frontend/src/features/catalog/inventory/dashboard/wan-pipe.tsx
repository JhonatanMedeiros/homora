/**
 * The stretch between the internet and the router: as thick as what the WAN interface averaged in
 * its last measured minute, and a thin dashed line when nothing says.
 */
import type { CSSProperties } from 'react';
import { networkTrafficRoutes, type TrafficDevice, type TrafficSource } from '@homora/contracts';
import { TRAFFIC_LIMITS } from '@homora/shared';
import { cn } from '@homora/ui/lib/utils';
import { formatMbps } from '@/lib/data-units';
import { useApiQuery } from '@/lib/server-state';
import { formatTime, t } from '@/i18n';
import { bandWidth } from '../topology/index';
import { barsOf, latestOf } from '../traffic/index';

/** Across the page on a wide screen; down it on a phone, beside the drawings. */
const PIPE = 'flex min-w-0 items-center justify-center gap-3 md:flex-col md:gap-1';
const LINES = 'flex h-8 w-20 shrink-0 justify-center gap-1 md:h-auto md:w-full md:flex-col';
const LINE = 'h-full w-(--w) rounded-full md:h-(--w) md:w-full';

function Band({ bps, className }: { bps: number; className: string }) {
  if (bps <= 0) return null;
  // A third thicker than on the map: here there is one path to read, not a drawing of many.
  const style = { '--w': `${bandWidth(bps) * 1.33}px` } as CSSProperties;
  return <span aria-hidden="true" className={cn(LINE, className)} style={style} />;
}

/** A link that is known to be there and not measured, or measured at zero. */
const Bare = ({ dashed }: { dashed?: boolean }) => (
  <span
    aria-hidden="true"
    className={cn(
      'h-full w-0 border-l md:h-0 md:w-full md:border-t md:border-l-0',
      dashed && 'border-dashed border-muted-foreground',
    )}
  />
);

export function DevicesPipe() {
  return (
    <div className={PIPE}>
      <div className={LINES}>
        <Bare />
      </div>
      {/* Keeps the text column of the phone layout aligned with the measured stretch. */}
      <span className="flex-1 md:hidden" />
    </div>
  );
}

function Unmeasured({ text }: { text: string }) {
  return (
    <div className={PIPE}>
      <div className={LINES}>
        <Bare dashed />
      </div>
      <p className="m-0 flex-1 text-xs text-muted-foreground md:flex-none md:text-center">{text}</p>
    </div>
  );
}

function Measured({ source, device }: { source: TrafficSource; device: TrafficDevice }) {
  const history = useApiQuery(
    networkTrafficRoutes.history,
    { query: { connectionId: source.connectionId, device: device.device, period: '1h' } },
    { refetchInterval: 30_000 },
  );
  const { data, isError } = history;
  if (!data) return <Unmeasured text={t(isError ? 'nettraffic.historyError' : 'common.loading')} />;
  const latest = latestOf(barsOf(data));
  if (!latest) return <Unmeasured text={t('nettraffic.nothing')} />;
  // An old last value is named as such and draws no thickness: it is not the traffic of now.
  const old = data.to - latest.at > TRAFFIC_LIMITS.maxGapSeconds * 1000;
  const quiet = latest.down === 0 && !latest.up;
  return (
    <div className={PIPE}>
      <div className={LINES}>
        {old || quiet ? (
          <Bare dashed={old} />
        ) : (
          <>
            <Band bps={latest.down!} className="bg-accent-text" />
            <Band bps={latest.up ?? 0} className="bg-info" />
          </>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col text-xs md:flex-none md:items-center md:text-center">
        <p className="m-0 flex flex-wrap gap-x-3 font-mono tabular-nums md:justify-center">
          <span className="text-accent-text">
            <span aria-hidden="true">↓ </span>
            <span className="sr-only">{t('netdev.download')}: </span>
            {formatMbps(latest.down!)}
          </span>
          <span className="text-info">
            <span aria-hidden="true">↑ </span>
            <span className="sr-only">{t('netdev.upload')}: </span>
            {latest.up === null ? t('netdev.notMeasured') : formatMbps(latest.up)}
          </span>
        </p>
        <p className="m-0 text-muted-foreground">
          {[
            t(old ? 'netdash.lastMeasured' : 'netdash.minuteAverage', {
              time: formatTime(latest.at),
            }),
            isError ? t('netdash.old') : '',
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
    </div>
  );
}

export function WanPipe({
  found,
  unread,
  failed,
}: {
  found: { source: TrafficSource; device: TrafficDevice } | null;
  /** The sources have not answered, so there is no telling whether anything measures this. */
  unread?: boolean;
  failed?: boolean;
}) {
  if (unread) return <Unmeasured text={t(failed ? 'netdash.wanUnread' : 'common.loading')} />;
  // Only an interface that is a WAN one says what crosses this stretch.
  if (!found) return <Unmeasured text={t('netdash.noWanTraffic')} />;
  return <Measured {...found} />;
}
