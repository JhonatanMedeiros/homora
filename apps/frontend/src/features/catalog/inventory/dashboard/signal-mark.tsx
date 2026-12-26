import { Link } from 'react-router';
import { cn } from '@homora/ui/lib/utils';
import { DeviceArt } from '@/components/device-art';
import { ServiceIcon } from '@/components/service-icon';
import { useIsMobile } from '@/hooks/use-mobile';
import { t } from '@/i18n';
import { devicePath } from '../devices/index';
import { clientName, qualityOf, type Heard } from './signal-scale';

/**
 * One client on the ruler; a linked one leads to its page. Not on a phone, where the columns leave
 * no room for a touch target: the table below links them there.
 */
export function SignalMark({ client }: { client: Heard }) {
  const phone = useIsMobile();
  const name = clientName(client);
  const label = t('netdash.signal.client', {
    name,
    dbm: client.signalDbm,
    quality: t(`netdash.signal.${qualityOf(client.signalDbm)}`),
  });
  const art = client.device?.icon ? (
    <ServiceIcon icon={client.device.icon} name={name} />
  ) : (
    <DeviceArt kind={client.device?.deviceType ?? 'unknown'} className="size-full" />
  );
  const shape = 'grid size-6 place-items-center sm:size-8 [&_img]:size-5 [&>svg]:size-full';
  return client.device && !phone ? (
    <Link
      to={devicePath(client.device.uid)}
      aria-label={label}
      title={label}
      className={cn(shape, 'rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring')}
    >
      {art}
    </Link>
  ) : (
    <span role="img" aria-label={label} title={label} className={shape}>
      {art}
    </span>
  );
}
