/** What sources said about one device, newest first, with its intervals. */
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import {
  networkDeviceRoutes,
  type DeviceSighting,
  type NetworkDeviceDetail,
} from '@homora/contracts';
import { FormError } from '@/components/form-error';
import { api } from '@/lib/api-client';
import { formatDateTime, t } from '@/i18n';
import { ConfirmDialog } from '../confirm-dialog';
import { Section } from '../section';
import { useInventoryAction } from '../use-inventory';
import { ReadingFacts } from './waiting-readings';

function Reading({
  sighting,
  onUnlink,
  pending,
}: {
  sighting: DeviceSighting;
  onUnlink: () => void;
  pending: boolean;
}) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2 font-medium break-words">
          {sighting.source.name}
          <Badge variant={sighting.status === 'current' ? 'secondary' : 'outline'}>
            {t(`netdev.reading.${sighting.status}`)}
          </Badge>
        </p>
        {sighting.hostname ? <p className="text-sm break-words">{sighting.hostname}</p> : null}
        <ReadingFacts sighting={sighting} />
        <p className="text-xs text-muted-foreground">
          {t('netdev.reading.interval', {
            from: formatDateTime(sighting.firstSeenAt),
            to: formatDateTime(sighting.endedAt ?? sighting.lastSeenAt),
          })}
        </p>
      </div>
      {sighting.status === 'ended' ? null : (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="pointer-coarse:h-11"
          aria-label={t('netdev.unlinkNamed', { source: sighting.source.name })}
          disabled={pending}
          onClick={onUnlink}
        >
          {t('netdev.unlink')}
        </Button>
      )}
    </li>
  );
}

export function DeviceReadings({ device }: { device: NetworkDeviceDetail }) {
  const unlink = useInventoryAction((id: number) =>
    api.request(networkDeviceRoutes.unlink, { params: { uid: device.uid, id: String(id) } }),
  );
  const erase = useInventoryAction(() =>
    api.request(networkDeviceRoutes.eraseHistory, { params: { uid: device.uid } }),
  );
  return (
    <Section
      title={t('netdev.readings')}
      actions={
        device.sightings.length > 0 ? (
          <ConfirmDialog
            destructive
            trigger={t('netdev.eraseOne')}
            title={t('netdev.eraseOneTitle')}
            description={t('netdev.eraseOneHint')}
            confirm={t('netdev.erase')}
            action={{
              mutate: (done) => erase.mutate(undefined, { onSuccess: done }),
              isPending: erase.isPending,
              error: erase.error,
              reset: erase.reset,
            }}
          />
        ) : undefined
      }
    >
      {unlink.error ? <FormError>{unlink.error.message}</FormError> : null}
      {device.sightings.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('netdev.noReadings')}</p>
      ) : (
        <ul className="flex flex-col divide-y">
          {device.sightings.map((sighting) => (
            <Reading
              key={sighting.id}
              sighting={sighting}
              pending={unlink.isPending}
              onUnlink={() => unlink.mutate(sighting.id)}
            />
          ))}
        </ul>
      )}
    </Section>
  );
}
