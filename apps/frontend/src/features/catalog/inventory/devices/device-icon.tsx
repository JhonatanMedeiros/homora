import {
  BatteryCharging,
  Box,
  Cable,
  HardDrive,
  MonitorSmartphone,
  PcCase,
  Radio,
  Server,
  Wifi,
} from 'lucide-react';
import { cn } from '@homora/ui/lib/utils';
import type { NetworkDevice } from '@homora/contracts';
import { ServiceIcon } from '@/components/service-icon';

const BY_TYPE = {
  'access-point': Radio,
  server: Server,
  'mini-pc': PcCase,
  nas: HardDrive,
  ups: BatteryCharging,
};
const BY_LINK = { unknown: MonitorSmartphone, wired: Cable, wifi: Wifi, virtual: Box };

/**
 * What a device nobody gave an icon to shows: what its record says it is, or else how it
 * connects, never a guess from its name or maker.
 */
export function DeviceGlyph({
  type,
  link,
}: {
  type: NetworkDevice['deviceType'];
  link: NetworkDevice['linkType'];
}) {
  const Glyph = type ? BY_TYPE[type] : BY_LINK[link];
  return <Glyph aria-hidden="true" className="size-4" />;
}

export function DeviceIcon({
  icon,
  name,
  link,
  type,
  className,
}: {
  icon: string;
  name: string;
  link: NetworkDevice['linkType'];
  type: NetworkDevice['deviceType'];
  className?: string;
}) {
  return (
    <span className={cn('grid size-8 shrink-0 place-items-center rounded-md bg-muted', className)}>
      {icon ? <ServiceIcon icon={icon} name={name} /> : <DeviceGlyph type={type} link={link} />}
    </span>
  );
}
