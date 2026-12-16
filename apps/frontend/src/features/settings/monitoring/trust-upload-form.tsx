import type { MonitoringTrust as Trust } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { Field, FieldDescription, FieldLabel } from '@homora/ui/field';
import { FileField } from '@homora/ui/file-field';
import { Spinner } from '@homora/ui/spinner';
import { t } from '@/i18n/index';

/** Choose a bundle to upload, or remove the one in use. */
export function TrustUploadForm({
  trust,
  file,
  busy,
  onFile,
  onChange,
}: {
  trust: Trust | null;
  file: File | null;
  busy: 'upload' | 'remove' | null;
  onFile: (file: File | null) => void;
  onChange: (remove: boolean) => void;
}) {
  return (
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
          onSelect={onFile}
          onClear={() => onFile(null)}
        />
        <FieldDescription>{t('settings.trust.fileHint')}</FieldDescription>
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button disabled={!file || Boolean(busy)} onClick={() => onChange(false)}>
          {busy === 'upload' && <Spinner data-icon="inline-start" />}
          {t('settings.trust.upload')}
        </Button>
        <Button
          variant="outline"
          disabled={
            Boolean(busy) || !trust || (!trust.invalid && (trust.certificates?.length ?? 0) === 0)
          }
          onClick={() => onChange(true)}
        >
          {busy === 'remove' && <Spinner data-icon="inline-start" />}
          {t('settings.trust.remove')}
        </Button>
      </div>
    </>
  );
}
