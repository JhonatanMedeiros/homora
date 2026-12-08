import { Button } from '@homora/ui/button';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { Spinner } from '@homora/ui/spinner';
import { t } from '@/i18n';

/** The title and description the public page shows. */
export function PublicStatusContentForm({
  title,
  description,
  saving,
  dirty,
  onTitle,
  onDescription,
  onSave,
}: {
  title: string;
  description: string;
  saving: boolean;
  dirty: boolean;
  onTitle: (title: string) => void;
  onDescription: (description: string) => void;
  onSave: () => void;
}) {
  return (
    <form
      className="flex flex-col gap-4 p-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSave();
      }}
    >
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="public-status-name">{t('settings.public.titleLabel')}</FieldLabel>
          <Input
            id="public-status-name"
            value={title}
            maxLength={60}
            placeholder={t('settings.public.titlePlaceholder')}
            onChange={(event) => onTitle(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="public-status-description">
            {t('settings.public.descriptionLabel')}
          </FieldLabel>
          <Input
            id="public-status-description"
            value={description}
            maxLength={160}
            placeholder={t('settings.public.descriptionPlaceholder')}
            onChange={(event) => onDescription(event.target.value)}
          />
          <FieldDescription>{t('settings.public.descriptionHint')}</FieldDescription>
        </Field>
      </FieldGroup>
      <div>
        <Button type="submit" variant="secondary" disabled={saving || !dirty}>
          {saving && <Spinner data-icon="inline-start" />}
          {t('settings.public.save')}
        </Button>
      </div>
    </form>
  );
}
