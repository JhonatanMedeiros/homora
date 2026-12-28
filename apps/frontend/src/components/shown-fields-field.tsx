import { useId } from 'react';
import { resolveWidget } from '@homora/integrations';
import { Button } from '@homora/ui/button';
import { Checkbox } from '@homora/ui/checkbox';
import { Label } from '@homora/ui/label';
import { t, tOr } from '@/i18n';

/** Which information a widget of this type shows. Renders nothing when there is nothing to choose. */
export function ShownFieldsField({
  type,
  hidden,
  onChange,
}: {
  type: string;
  hidden: string[];
  onChange: (hidden: string[]) => void;
}) {
  const id = useId();
  const definition = resolveWidget(type);
  const fields = definition?.fields ?? [];
  if (fields.length === 0) return null;
  // A connection widget is only its values, so one of them has to stay.
  const onlyValues = definition?.source?.contract.startsWith('integration:') ?? false;
  const shown = fields.filter((field) => !hidden.includes(field.id));
  return (
    <fieldset className="flex min-w-0 flex-col gap-1">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <legend className="float-left text-sm font-medium">{t('shownFields.title')}</legend>
        {hidden.length > 0 && (
          <Button
            type="button"
            variant="link"
            size="sm"
            className="h-auto p-0 pointer-coarse:min-h-11"
            onClick={() => onChange([])}
          >
            {t('shownFields.all')}
          </Button>
        )}
      </div>
      <div className="flex max-h-60 flex-col overflow-y-auto">
        {fields.map((field) => {
          const checked = !hidden.includes(field.id);
          return (
            <Label
              key={field.id}
              className="flex min-h-9 items-center gap-2 pointer-coarse:min-h-11"
            >
              <Checkbox
                checked={checked}
                disabled={onlyValues && checked && shown.length === 1}
                aria-describedby={onlyValues ? `${id}-hint` : undefined}
                onCheckedChange={(next) =>
                  onChange(
                    next === true
                      ? hidden.filter((value) => value !== field.id)
                      : [...hidden, field.id],
                  )
                }
              />
              {tOr(field.label, field.label)}
            </Label>
          );
        })}
      </div>
      {onlyValues && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {t('shownFields.keepOne')}
        </p>
      )}
    </fieldset>
  );
}
