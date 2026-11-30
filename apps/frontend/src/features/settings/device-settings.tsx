import { useEffect, useState } from 'react';
import { DEVICE_NAME_MAX, devicePairing, type Device, type IssuedDevice } from '@homora/shared';
import { Plus, Smartphone } from 'lucide-react';
import { Alert, AlertDescription } from '@homora/ui/alert';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@homora/ui/alert-dialog';
import { Button } from '@homora/ui/button';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { CopyButton } from '@/components/copy-button';
import { QrCode } from '@/components/qr-code';
import { SectionTitle } from '@/components/section-title';
import { SectionSkeleton } from '@/components/skeletons';
import { formatDateTime, t } from '@/i18n';
import { requestJson } from '@/lib/api';

const list = async () =>
  ((await requestJson('/api/devices', t('devices.loadError'))) as { devices: Device[] }).devices;

const message = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

/** Tokens that let the phone and watch apps read the status of the services. */
export function DeviceSettings() {
  const [devices, setDevices] = useState<Device[] | null>(null);
  const [name, setName] = useState('');
  const [issued, setIssued] = useState<IssuedDevice | null>(null);
  const [revoking, setRevoking] = useState<Device | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    list()
      .then((items) => active && setDevices(items))
      .catch((cause) => active && setError(message(cause, t('devices.loadError'))));
    return () => {
      active = false;
    };
  }, []);

  async function create() {
    setBusy(true);
    setError('');
    try {
      const created = (await requestJson('/api/devices', t('devices.createError'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      })) as IssuedDevice;
      setIssued(created);
      setName('');
      setDevices(await list());
    } catch (cause) {
      setError(message(cause, t('devices.createError')));
    } finally {
      setBusy(false);
    }
  }

  async function revoke(device: Device) {
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`/api/devices/${device.id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error(t('devices.revokeError'));
      if (issued?.id === device.id) setIssued(null);
      setDevices(await list());
    } catch (cause) {
      setError(message(cause, t('devices.revokeError')));
    } finally {
      setBusy(false);
    }
  }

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
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void create();
        }}
      >
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="device-name">{t('devices.name')}</FieldLabel>
            <Input
              id="device-name"
              required
              maxLength={DEVICE_NAME_MAX}
              placeholder={t('devices.namePlaceholder')}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </Field>
          <Button type="submit" className="w-fit" disabled={busy || !name.trim()}>
            <Plus data-icon="inline-start" />
            {t('devices.create')}
          </Button>
        </FieldGroup>
      </form>
      {issued && (
        <div role="status" className="flex flex-col gap-3 rounded-lg border border-primary p-4">
          <h3 className="font-medium">{t('devices.created', { name: issued.name })}</h3>
          <p className="text-sm text-muted-foreground">{t('devices.once')}</p>
          <Input
            readOnly
            aria-label={t('devices.token')}
            value={issued.token}
            className="font-mono"
            onFocus={(event) => event.currentTarget.select()}
          />
          {/* The apps refuse plain HTTP, so a code with such an address would be of no use. */}
          {window.location.protocol === 'https:' ? (
            <div className="flex flex-col items-start gap-2">
              <p className="text-sm text-muted-foreground">{t('devices.qrHint')}</p>
              <QrCode
                value={devicePairing(window.location.origin, issued.token)}
                label={t('devices.qrLabel')}
              />
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{t('devices.qrNeedsHttps')}</p>
          )}
          <div className="flex flex-wrap gap-2">
            <CopyButton
              text={issued.token}
              label={t('devices.copy')}
              onFailed={() => setError(t('devices.copyFailed'))}
            />
            <Button type="button" variant="ghost" onClick={() => setIssued(null)}>
              {t('devices.done')}
            </Button>
          </div>
        </div>
      )}
      {devices === null && !error && <SectionSkeleton label={t('devices.loading')} />}
      {devices && (
        <section aria-labelledby="devices-list-title" className="flex flex-col gap-3">
          <SectionTitle id="devices-list-title" count={devices.length}>
            {t('devices.list')}
          </SectionTitle>
          {devices.length === 0 && (
            <p className="text-sm text-muted-foreground">{t('devices.empty')}</p>
          )}
          {devices.map((device) => (
            <div
              key={device.id}
              className="flex flex-wrap items-center gap-3 rounded-lg border p-4"
            >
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
                onClick={() => setRevoking(device)}
              >
                {t('devices.revoke')}
              </Button>
            </div>
          ))}
        </section>
      )}
      <AlertDialog open={revoking !== null} onOpenChange={(open) => !open && setRevoking(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t('devices.revokeTitle', { name: revoking?.name ?? '' })}
            </AlertDialogTitle>
            <AlertDialogDescription>{t('devices.revokeHint')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('devices.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => revoking && void revoke(revoking)}
            >
              {t('devices.revoke')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
