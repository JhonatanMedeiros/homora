import { useState } from 'react';
import type { IconView } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { Field, FieldLabel } from '@homora/ui/field';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t } from '@/i18n';
import type { IconLibraryState } from './use-icon-library';

/** An icon in use is only removed once it is said what its cards show instead. */
export function IconRemove({
  icon,
  library,
  onDone,
}: {
  icon: IconView;
  library: IconLibraryState;
  onDone: () => void;
}) {
  const [replacement, setReplacement] = useState('');
  const used = icon.uses.length > 0;
  const id = `icon-remove-${icon.id}`;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm">
        {used
          ? t('iconLibrary.affects', { cards: icon.uses.map((use) => use.name).join(', ') })
          : t('iconLibrary.unused')}
      </p>
      {used && (
        <Field>
          <FieldLabel htmlFor={id}>{t('iconLibrary.instead')}</FieldLabel>
          <FormSelect
            id={id}
            value={replacement}
            onChange={(event) => setReplacement(event.target.value)}
          >
            <FormSelectOption value="">{t('iconLibrary.initial')}</FormSelectOption>
            {(library.icons ?? [])
              .filter((other) => other.id !== icon.id)
              .map((other) => (
                <FormSelectOption key={other.id} value={`upload:${other.id}`}>
                  {other.name}
                </FormSelectOption>
              ))}
          </FormSelect>
        </Field>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" className="pointer-coarse:h-11" onClick={onDone}>
          {t('iconLibrary.cancel')}
        </Button>
        <Button
          type="button"
          variant="destructive"
          className="pointer-coarse:h-11"
          disabled={library.busy}
          onClick={() => {
            void (async () => {
              if (await library.remove(icon.id, used ? replacement : undefined)) onDone();
            })();
          }}
        >
          {t('iconLibrary.confirmRemove')}
        </Button>
      </div>
    </div>
  );
}
