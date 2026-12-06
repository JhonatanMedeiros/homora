import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Alert, AlertDescription } from '@homora/ui/alert';
import { Button } from '@homora/ui/button';
import { Field, FieldDescription, FieldLabel } from '@homora/ui/field';
import { FileField } from '@homora/ui/file-field';
import { Skeleton } from '@homora/ui/skeleton';
import { Spinner } from '@homora/ui/spinner';
import { LoadingRegion } from '@/components/skeletons';
import { t } from '@/i18n';
import { SettingsGroup } from '@/components/setting-row';
import { monitoring, type MonitoringTrust as Trust } from '@homora/contracts';
import { api } from '@/lib/api-client';

function listedCertificates(certificates: Trust['certificates']) {
  const seen = new Map<string, number>();
  return certificates.map((certificate) => {
    const base = `${certificate.subject}\n${certificate.validFrom}\n${certificate.validTo}`;
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    return { certificate, key: count === 1 ? base : `${base}#${count}` };
  });
}

export function MonitoringTrustSettings() {
  const [trust, setTrust] = useState<Trust | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<'upload' | 'remove' | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    api
      .request(monitoring.trust, { signal: controller.signal })
      .then(setTrust)
      .catch(() => {
        if (!controller.signal.aborted) setError(t('settings.trust.loadError'));
      });
    return () => controller.abort();
  }, []);
  async function change(remove: boolean) {
    setError('');
    setBusy(remove ? 'remove' : 'upload');
    try {
      if (!remove && (!file || file.size > 65_536)) throw new Error();
      setTrust(
        remove
          ? await api.request(monitoring.removeTrust)
          : await api.request(monitoring.setTrust, {
              body: { bundle: (await file?.text()) ?? '' },
            }),
      );
      setFile(null);
      toast.success(t('settings.trust.saved'));
    } catch {
      setError(t('settings.trust.saveError'));
      toast.error(t('settings.trust.saveError'));
    } finally {
      setBusy(null);
    }
  }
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
        {listedCertificates(trust?.certificates ?? []).map(({ certificate, key }) => (
          <div key={key} className="text-sm">
            <p className="break-all">{certificate.subject}</p>
            <p className="text-muted-foreground">
              {t('settings.trust.validity', {
                from: new Date(certificate.validFrom).toLocaleDateString(),
                to: new Date(certificate.validTo).toLocaleDateString(),
              })}
            </p>
          </div>
        ))}
        {(trust || error) && (
          <>
            <Field>
              <FieldLabel htmlFor="monitoring-ca-file">{t('settings.trust.file')}</FieldLabel>
              <FileField
                chooseLabel={t('common.chooseFile')}
                removeLabel={(name) => t('common.removeFile', { name })}
                id="monitoring-ca-file"
                accept=".pem,.crt"
                disabled={Boolean(busy)}
                value={file ? { name: file.name, size: file.size } : null}
                onSelect={setFile}
                onClear={() => setFile(null)}
              />
              <FieldDescription>{t('settings.trust.fileHint')}</FieldDescription>
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button disabled={!file || Boolean(busy)} onClick={() => void change(false)}>
                {busy === 'upload' && <Spinner data-icon="inline-start" />}
                {t('settings.trust.upload')}
              </Button>
              <Button
                variant="outline"
                disabled={
                  Boolean(busy) ||
                  !trust ||
                  (!trust.invalid && (trust.certificates?.length ?? 0) === 0)
                }
                onClick={() => void change(true)}
              >
                {busy === 'remove' && <Spinner data-icon="inline-start" />}
                {t('settings.trust.remove')}
              </Button>
            </div>
          </>
        )}
      </div>
    </SettingsGroup>
  );
}
