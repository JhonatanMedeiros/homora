/** One access point on the overview: how many are on it and how many hear it weakly. */
import type { WifiSource } from '@homora/contracts';
import { cn } from '@homora/ui/lib/utils';
import { WEAK_SIGNAL_DBM } from '@homora/shared';
import { DeviceArt } from '@/components/device-art';
import { t } from '@/i18n';
import { clientsUnread, countsOf, wirelessTotal } from '../wifi/index';

type Point = NonNullable<NonNullable<WifiSource['collection']>['reading']>['accessPoints'][number];

export function AccessPointRow({ source, point }: { source: WifiSource; point: Point }) {
  const reading = source.collection!.reading!;
  const current = source.collection!.current;
  const clients = source.clients.filter((client) => client.accessPointId === point.id);
  const measured = clients.filter((client) => client.signalDbm !== null);
  const weak = measured.filter((client) => client.signalDbm! <= WEAK_SIGNAL_DBM).length;
  const count = wirelessTotal(point);
  const unread = clientsUnread(point);
  const connected = point.state === 'connected';
  const rule = countsOf(reading);
  const counted = rule.counted && reading.wireless !== null;
  const signal = () => {
    if (!current) return t('netdash.old');
    if (!connected) return t(`netwifi.state.${point.state}`);
    if (!counted || measured.length === 0) return t('netdash.signalUnknown');
    // A shortened list is a sample, so it says nothing about the clients it left out.
    if (rule.atLeast)
      return weak > 0 ? t('netdash.weakAtLeast', { count: weak }) : t('netdash.noWeakListed');
    return weak > 0 ? t('netdash.weak', { count: weak }) : t('netdash.noWeak');
  };
  const dot = () => {
    if (!current || (connected ? !counted : point.state !== 'disconnected'))
      return 'ring-[1.5px] ring-muted-foreground ring-inset';
    if (!connected) return 'bg-destructive';
    return weak > 0 ? 'bg-warning' : 'bg-success';
  };
  const clientsText = () => {
    if (reading.wireless === null) return t('netdash.clientsUnknown');
    // An old reading with nobody in it says nothing about now.
    if (!counted || unread || (!current && count === 0)) return t('netdash.clientsUncounted');
    return t(rule.atLeast ? 'netdash.clientsAtLeast' : 'netdash.clients', { count });
  };
  return (
    <li className="flex items-center justify-between gap-3">
      <span className="flex min-w-0 items-center gap-2.5">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted">
          <DeviceArt kind="access-point" className="size-8" />
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="break-words">{point.name}</span>
          <span className="text-xs text-muted-foreground">{signal()}</span>
          {unread ? (
            <span className="text-xs text-muted-foreground">{t('netwifi.notConnectedUnread')}</span>
          ) : null}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-2 text-xs">
        <span aria-hidden="true" className={cn('size-2 rounded-full', dot())} />
        {clientsText()}
      </span>
    </li>
  );
}
