import { Alert, AlertDescription } from '@homora/ui/alert';
import { Skeleton } from '@homora/ui/skeleton';
import { SettingsGroup } from '@/components/setting-row';
import { LoadingRegion } from '@/components/skeletons';
import { t } from '@/i18n/index';
import { TrustCertificates } from './trust-certificates';
import { TrustUploadForm } from './trust-upload-form';
import { useMonitoringTrust } from './use-monitoring-trust';

export function MonitoringTrustSettings() {
  const { trust, file, setFile, error, busy, change } = useMonitoringTrust();
  return (
    <SettingsGroup id="monitoring-trust" title={t('settings.trust.title')}>
      <div className="flex flex-col gap-4 p-4">
        <p className="text-sm text-muted-foreground">{t('settings.trust.hint')}</p>
        {!trust && !error && (
          <LoadingRegion label={t('settings.trust.loading')} className="flex flex-col gap-3">
            <Skeleton className="h-4 w-2/3 motion-reduce:animate-none" />
            <Skeleton className="h-10 w-full motion-reduce:animate-none" />
          </LoadingRegion>
        )}
        {(error || trust?.invalid) && (
          <Alert variant="destructive">
            <AlertDescription>{error || t('settings.trust.invalid')}</AlertDescription>
          </Alert>
        )}
        <TrustCertificates certificates={trust?.certificates ?? []} />
        {(trust || error) && (
          <TrustUploadForm
            trust={trust}
            file={file}
            busy={busy}
            onFile={setFile}
            onChange={(remove) => void change(remove)}
          />
        )}
      </div>
    </SettingsGroup>
  );
}
