import { Alert, AlertDescription } from '@homora/ui/alert';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { SectionSkeleton } from '@/components/skeletons';
import { t } from '@/i18n/index';
import { DeviceCreateForm } from './device-create-form';
import { DeviceLists } from './device-lists';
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
        <h2 id="devices-title" className="text-xl">
          {t('devices.title')}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{t('devices.hint')}</p>
      </div>
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="device-server">{t('devices.server')}</FieldLabel>
          <Input id="device-server" readOnly value={window.location.origin} className="font-mono" />
          <FieldDescription>{t('devices.serverHint')}</FieldDescription>
        </Field>
      </FieldGroup>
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
