import { devicePairing, type IssuedDevice } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { Input } from '@homora/ui/input';
import { CopyButton } from '@/components/copy-button';
import { QrCode } from '@/components/qr-code';
import { t } from '@/i18n/index';

/** The token of a device just issued; it is shown once, with a QR code to pair the app. */
export function IssuedDeviceCard({
  issued,
  onDone,
  onCopyFailed,
}: {
  issued: IssuedDevice;
  onDone: () => void;
  onCopyFailed: () => void;
}) {
  return (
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
        <CopyButton text={issued.token} label={t('devices.copy')} onFailed={onCopyFailed} />
        <Button type="button" variant="ghost" onClick={onDone}>
          {t('devices.done')}
        </Button>
      </div>
    </div>
  );
}
