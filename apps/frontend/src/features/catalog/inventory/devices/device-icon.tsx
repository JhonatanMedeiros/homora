import { Box, Cable, MonitorSmartphone, Wifi } from 'lucide-react';
import { cn } from '@homora/ui/lib/utils';
import type { NetworkDevice } from '@homora/contracts';
import { ServiceIcon } from '@/components/service-icon';

/** A device nobody gave an icon to shows how it connects, never a guess of what it is. */
const BY_LINK = { unknown: MonitorSmartphone, wired: Cable, wifi: Wifi, virtual: Box };

export function DeviceIcon({
  icon,
  name,
  link,
  className,
}: {
  icon: string;
  name: string;
  link: NetworkDevice['linkType'];
  className?: string;
}) {
  const Fallback = BY_LINK[link];
  return (
    <span className={cn('grid size-8 shrink-0 place-items-center rounded-md bg-muted', className)}>
      {icon ? (
        <ServiceIcon icon={icon} name={name} />
      ) : (
        <Fallback aria-hidden="true" className="size-4" />
      )}
    </span>
  );
}
