import type { Device } from '@homora/shared';
import { Smartphone } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { SectionTitle } from '@/components/section-title';
import { formatDateTime, t } from '@/i18n/index';

/** The devices that hold a token, each with the way to revoke it. */
export function DeviceList({
  devices,
  busy,
  onRevoke,
}: {
  devices: Device[];
  busy: boolean;
  onRevoke: (device: Device) => void;
}) {
  return (
    <section aria-labelledby="devices-list-title" className="flex flex-col gap-3">
      <SectionTitle id="devices-list-title" count={devices.length}>
        {t('devices.list')}
      </SectionTitle>
      {devices.length === 0 && (
        <p className="text-sm text-muted-foreground">{t('devices.empty')}</p>
      )}
      {devices.map((device) => (
        <div key={device.id} className="flex flex-wrap items-center gap-3 rounded-lg border p-4">
          <Smartphone aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-medium">{device.name}</h3>
            <p className="text-sm text-muted-foreground">
              {t('devices.addedAt', { date: formatDateTime(device.createdAt) })}
              {' · '}
              {device.lastUsedAt === null
                ? t('devices.neverUsed')
                : t('devices.lastUsed', { date: formatDateTime(device.lastUsedAt) })}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => onRevoke(device)}
          >
            {t('devices.revoke')}
          </Button>
        </div>
      ))}
    </section>
  );
}
