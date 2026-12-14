import { Button } from '@homora/ui/button';
import { Spinner } from '@homora/ui/spinner';
import { FormError } from '@/components/form-error';
import { t } from '@/i18n';

/** The refusal, if any, and the two ways out of a form. */
export function FormFooter({
  error,
  pending,
  disabled,
  label,
  onCancel,
}: {
  error: Error | null;
  pending: boolean;
  disabled: boolean;
  label: string;
  onCancel: () => void;
}) {
  return (
    <>
      {error ? <FormError>{error.message}</FormError> : null}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          {t('inventory.cancel')}
        </Button>
        <Button type="submit" disabled={pending || disabled}>
          {pending ? <Spinner data-icon="inline-start" /> : null}
          {label}
        </Button>
      </div>
    </>
  );
}
