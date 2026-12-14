import { Button } from '@homora/ui/button';
import { Spinner } from '@homora/ui/spinner';
import { FormError } from '@/components/form-error';
import { t } from '@/i18n';

/** The failure, cancel and save of a knowledge form. */
export function FormActions({
  error,
  pending,
  disabled,
  label = t('knowledge.save'),
  onCancel,
}: {
  error: string | undefined;
  pending: boolean;
  disabled?: boolean;
  label?: string;
  onCancel: () => void;
}) {
  return (
    <>
      <FormError>{error}</FormError>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          {t('knowledge.cancel')}
        </Button>
        <Button type="submit" disabled={pending || disabled}>
          {pending && <Spinner />}
          {pending ? t('knowledge.saving') : label}
        </Button>
      </div>
    </>
  );
}
