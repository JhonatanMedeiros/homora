import { Badge } from '@homora/ui/badge';
import { CircleCheck, CircleHelp, CircleX, Clock, TriangleAlert } from 'lucide-react';
import type { NetworkDevice } from '@homora/contracts';
import { t } from '@/i18n';
import { stateName } from './device-text';

const ICONS = { online: CircleCheck, offline: CircleX, stale: Clock, unknown: CircleHelp };

/** The state in words with a shape, so color is never what tells them apart. */
export function DeviceBadges({ device }: { device: NetworkDevice }) {
  const Icon = ICONS[device.state];
  return (
    <>
      <Badge variant={device.state === 'offline' ? 'destructive' : 'secondary'}>
        <Icon aria-hidden="true" />
        {stateName(device.state)}
      </Badge>
      {device.conflicts.length > 0 ? (
        <Badge variant="outline">
          <TriangleAlert aria-hidden="true" />
          {t('netdev.review')}
        </Badge>
      ) : null}
    </>
  );
}
