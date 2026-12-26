import { useId } from 'react';
import { DEVICE_LIMITS } from '@homora/shared';
import { Field, FieldDescription, FieldLabel } from '@homora/ui/field';
import { Textarea } from '@homora/ui/textarea';
import { t } from '@/i18n';

export function MacField({
  value,
  wrong,
  onChange,
}: {
  value: string;
  /** The first address typed that is not one. */
  wrong: string | null;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <Field>
      <FieldLabel htmlFor={id}>{t('netdev.macs')}</FieldLabel>
      <Textarea
        id={id}
        rows={2}
        className="font-mono"
        aria-invalid={wrong !== null}
        aria-describedby={`${id}-hint`}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <FieldDescription id={`${id}-hint`}>
        {wrong === null
          ? t('netdev.macsHint', { limit: DEVICE_LIMITS.macs })
          : t('netdev.macsInvalid', { value: wrong })}
      </FieldDescription>
    </Field>
  );
}
