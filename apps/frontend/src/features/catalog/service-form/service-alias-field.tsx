import { toast } from 'sonner';
import { Field, FieldDescription, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { CopyButton } from '@/components/copy-button';
import { t } from '@/i18n/index';

/** The short name that opens the service at /go/<alias>, with a copy button once it is saved. */
export function ServiceAliasField({
  value,
  saved,
  onChange,
}: {
  value: string;
  saved: string | null | undefined;
  onChange: (alias: string | null) => void;
}) {
  return (
    <Field className="sm:col-span-2">
      <FieldLabel htmlFor="service-alias">{t('form.alias')}</FieldLabel>
      <Input
        id="service-alias"
        value={value}
        maxLength={63}
        autoComplete="off"
        onChange={(e) => onChange(e.target.value || null)}
      />
      <FieldDescription>{t('form.aliasHint')}</FieldDescription>
      {saved && (
        <div className="flex items-center gap-2">
          <code>{`${window.location.origin}/go/${saved}`}</code>
          <CopyButton
            text={`${window.location.origin}/go/${saved}`}
            label={t('form.aliasCopy')}
            onFailed={() => toast.error(t('settings.public.copyFailed'))}
          />
        </div>
      )}
    </Field>
  );
}
