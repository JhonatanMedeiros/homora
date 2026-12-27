import { cn } from '@homora/ui/lib/utils';
import type { NetworkDevice } from '@homora/contracts';
import { DeviceArt } from '@/components/device-art';
import { ServiceIcon } from '@/components/service-icon';

/**
 * A device on a tile: the icon a person chose, else the drawing of what its record says it is,
 * else the neutral one. The name beside it says the same, so the tile is silent.
 */
export function DeviceIcon({
  icon,
  name,
  type,
  className,
}: {
  icon: string;
  name: string;
  type: NetworkDevice['deviceType'];
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn('grid size-10 shrink-0 place-items-center rounded-lg bg-muted', className)}
    >
      {icon ? (
        <ServiceIcon icon={icon} name={name} />
      ) : (
        <DeviceArt kind={type ?? 'unknown'} className="size-4/5" />
      )}
    </span>
  );
}
