import { useReviewDevices } from './use-review-devices';
import type { Device } from '@homora/shared';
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
import { Input } from '@homora/ui/input';
import { Spinner } from '@homora/ui/spinner';
import { CopyButton } from '@/components/copy-button';
import { QrCode } from '@/components/qr-code';
import { SectionSkeleton } from '@/components/skeletons';
import { t } from '@/i18n/index';

export function ReviewDevices({ devices }: { devices: Device[] }) {
  const {
    listed,
    granting,
    setGranting,
    revoking,
    setRevoking,
    issued,
    setIssued,
    busy,
    error,
    setError,
    grant,
    revoke,
  } = useReviewDevices();
  const secure = window.location.protocol === 'https:';
  return (
    <section aria-labelledby="review-devices-title" className="flex flex-col gap-4">
      <div>
        <h2 id="review-devices-title" className="text-xl">
          {t('devices.reviewTitle')}
        </h2>
        <p className="text-sm text-muted-foreground">{t('devices.reviewHint')}</p>
      </div>
      {!secure && <p className="text-sm text-muted-foreground">{t('devices.reviewHttps')}</p>}
      {(error || listed.isError) && (
        <Alert variant="destructive">
          <AlertDescription>{t('devices.reviewError')}</AlertDescription>
        </Alert>
      )}
      {devices.map((device) => (
        <div key={device.id} className="flex flex-wrap items-center gap-3">
          <span className="flex-1">{device.name}</span>
          <Button
            type="button"
            variant="outline"
            disabled={!secure || busy}
            onClick={() => setGranting(device)}
          >
            {t('devices.reviewGrant')}
          </Button>
        </div>
      ))}
      {issued && (
        <div role="status" className="flex flex-col gap-3 rounded-lg border p-4">
          <p>{t('devices.reviewIssued')}</p>
          <Input readOnly aria-label={t('devices.reviewToken')} value={issued.token} />
          <QrCode
            value={JSON.stringify({
              homoraReview: 1,
              url: window.location.origin,
              token: issued.token,
            })}
            label={t('devices.reviewQr')}
          />
          <div className="flex gap-2">
            <CopyButton
              text={issued.token}
              label={t('devices.copy')}
              onFailed={() => setError(true)}
            />
            <Button variant="ghost" onClick={() => setIssued(null)}>
              {t('devices.done')}
            </Button>
          </div>
        </div>
      )}
      <h3 className="font-medium">{t('devices.reviewList')}</h3>
      {listed.isPending && <SectionSkeleton label={t('devices.loading')} />}
      {listed.data?.devices.length === 0 && (
        <p className="text-sm text-muted-foreground">{t('devices.reviewEmpty')}</p>
      )}
      {listed.data?.devices.map((device) => (
        <div key={device.id} className="flex flex-wrap items-center gap-3">
          <span className="flex-1">{device.name}</span>
          <Button variant="outline" disabled={busy} onClick={() => setRevoking(device)}>
            {t('devices.revoke')}
          </Button>
        </div>
      ))}
      <AlertDialog
        open={granting !== null}
        onOpenChange={(open) => !open && !busy && setGranting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t('devices.reviewConfirm', { name: granting?.name ?? '' })}
            </AlertDialogTitle>
            <AlertDialogDescription>{t('devices.reviewConfirmHint')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>{t('devices.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={(event) => {
                event.preventDefault();
                if (granting) void grant(granting);
              }}
            >
              {busy && <Spinner data-icon="inline-start" />}
              {t('devices.reviewGrant')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        open={revoking !== null}
        onOpenChange={(open) => !open && !busy && setRevoking(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t('devices.reviewRevokeTitle', { name: revoking?.name ?? '' })}
            </AlertDialogTitle>
            <AlertDialogDescription>{t('devices.reviewRevokeHint')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>{t('devices.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={busy}
              onClick={(event) => {
                event.preventDefault();
                if (revoking) void revoke(revoking);
              }}
            >
              {busy && <Spinner data-icon="inline-start" />}
              {t('devices.revoke')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
