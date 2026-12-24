import { Link } from 'react-router';
import type { NetworkDevice, NetworkDevicePage } from '@homora/contracts';
import { EmptyNote } from '@/components/empty-note';
import { ServiceIcon } from '@/components/service-icon';
import { t } from '@/i18n';
import { Pager } from '../pager';
import { DeviceBadges } from './device-badges';
import { devicePath } from './device-paths';
import { lastSeenText, linkName } from './device-text';

function DeviceRow({ device }: { device: NetworkDevice }) {
  return (
    <li className="relative flex gap-3 rounded-xl border bg-card p-3 hover:bg-muted/50">
      <span className="grid size-9 shrink-0 place-items-center rounded-md border">
        <ServiceIcon icon={device.icon} name={device.name} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={devicePath(device.uid)}
            className="min-w-0 font-medium break-words after:absolute after:inset-0"
          >
            {device.name}
          </Link>
          <DeviceBadges device={device} />
        </div>
        <p className="text-sm break-words text-muted-foreground">
          {[
            device.linkType === 'unknown' ? '' : linkName(device.linkType),
            [...new Set(device.addresses.map((item) => item.address))].slice(0, 3).join(', '),
            device.tags.map((tag) => `#${tag}`).join(' '),
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <p className="text-xs text-muted-foreground">{lastSeenText(device)}</p>
      </div>
    </li>
  );
}

export function DeviceList({
  data,
  onPage,
}: {
  data: NetworkDevicePage;
  onPage: (page: number) => void;
}) {
  return (
    <>
      {data.registered === 0 ? (
        <EmptyNote>{`${t('netdev.empty')}. ${t('netdev.emptyHint')}`}</EmptyNote>
      ) : data.total === 0 ? (
        <p role="status">{t('netdev.noMatch')}</p>
      ) : (
        <ul aria-label={t('netdev.list')} className="flex flex-col gap-2">
          {data.items.map((device) => (
            <DeviceRow key={device.uid} device={device} />
          ))}
        </ul>
      )}
      <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={onPage} />
    </>
  );
}
