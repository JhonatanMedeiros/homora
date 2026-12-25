import { Alert, AlertDescription } from '@homora/ui/alert';
import { MaturityBadge } from '@/components/maturity-badge';
import { SectionSkeleton } from '@/components/skeletons';
import { t } from '@/i18n/index';
import { DeviceCreateForm } from './device-create-form';
import { DeviceLists } from './device-lists';
import { DeviceServerField } from './device-server-field';
import { IssuedDeviceCard } from './issued-device-card';
import { RevokeDeviceDialog } from './revoke-device-dialog';
import { useDevices } from './use-devices';

/** Tokens that let the phone and watch apps read the status of the services. */
export function DeviceSettings() {
  const {
    devices,
    name,
    setName,
    issued,
    setIssued,
    revoking,
    setRevoking,
    busy,
    error,
    setError,
    create,
    revoke,
  } = useDevices();
  return (
    <section aria-labelledby="devices-title" className="flex max-w-2xl flex-col gap-8">
      <div>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h2 id="devices-title" className="text-xl">
            {t('devices.title')}
          </h2>
          <MaturityBadge maturity="beta" />
        </div>
        <p className="mt-1 text-sm text-muted-foreground">{t('devices.hint')}</p>
      </div>
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <DeviceServerField />
      <DeviceCreateForm name={name} busy={busy} onName={setName} onSubmit={() => void create()} />
      {issued && (
        <IssuedDeviceCard
          issued={issued}
          onDone={() => setIssued(null)}
          onCopyFailed={() => setError(t('devices.copyFailed'))}
        />
      )}
      {devices === null && !error && <SectionSkeleton label={t('devices.loading')} />}
      {devices && <DeviceLists devices={devices} busy={busy} onRevoke={setRevoking} />}
      <RevokeDeviceDialog
        device={revoking}
        onCancel={() => setRevoking(null)}
        onConfirm={(device) => void revoke(device)}
      />
    </section>
  );
}
