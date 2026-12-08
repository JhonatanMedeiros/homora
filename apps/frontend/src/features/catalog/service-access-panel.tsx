import type { ServiceInput } from '@homora/shared';
import { Checkbox } from '@homora/ui/checkbox';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@homora/ui/field';
import { t } from '@/i18n';

/** What the monitor may reach and whether the public status page lists the service. */
export function AccessPanel({
  value,
  onChange,
  isPublic,
  onPublicChange,
}: {
  value: ServiceInput;
  onChange: (value: ServiceInput) => void;
  isPublic: boolean;
  onPublicChange: (value: boolean) => void;
}) {
  return (
    <FieldGroup className="gap-3">
      <Field orientation="horizontal" className="items-start rounded-lg border p-3">
        <Checkbox
          id="service-private"
          checked={value.allowPrivate === true}
          onCheckedChange={(checked) =>
            onChange({
              ...value,
              allowPrivate: checked === true,
              ...(checked === true ? {} : { checkInsecure: false }),
            })
          }
        />
        <div className="flex flex-col gap-1">
          <FieldLabel htmlFor="service-private">{t('form.allowPrivate')}</FieldLabel>
          <FieldDescription>{t('form.allowPrivateHint')}</FieldDescription>
        </div>
      </Field>
      <Field orientation="horizontal" className="items-start rounded-lg border p-3">
        <Checkbox
          id="service-insecure-tls"
          disabled={!value.allowPrivate}
          checked={value.checkInsecure === true}
          onCheckedChange={(checked) => onChange({ ...value, checkInsecure: checked === true })}
        />
        <div className="flex flex-col gap-1">
          <FieldLabel htmlFor="service-insecure-tls">{t('form.insecureTls')}</FieldLabel>
          <FieldDescription>{t('form.insecureTlsHint')}</FieldDescription>
        </div>
      </Field>
      <Field orientation="horizontal" className="items-start rounded-lg border p-3">
        <Checkbox
          id="service-public"
          checked={isPublic}
          onCheckedChange={(checked) => onPublicChange(checked === true)}
        />
        <div className="flex flex-col gap-1">
          <FieldLabel htmlFor="service-public">{t('form.public')}</FieldLabel>
          <FieldDescription>{t('form.publicHint')}</FieldDescription>
        </div>
      </Field>
    </FieldGroup>
  );
}
