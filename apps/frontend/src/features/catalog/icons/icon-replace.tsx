import { useState } from 'react';
import { Replace } from 'lucide-react';
import { parseIconName, sameIconName, type IconFile, type IconView } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { Field, FieldDescription, FieldLabel } from '@homora/ui/field';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t } from '@/i18n';
import { FileButton } from './file-button';
import { ICON_ACCEPT, readIconFiles } from './icon-files';
import type { IconLibraryState } from './use-icon-library';

/** A name no other icon has, for the copy that only one card shows. */
function copyName(icon: IconView, card: string, icons: readonly IconView[]) {
  const base = parseIconName(`${icon.name} (${card})`.slice(0, 56)) ?? icon.name;
  let name = base;
  for (let at = 2; icons.some((other) => sameIconName(other.name, name)); at += 1)
    name = `${base} ${at}`;
  return name;
}

/** A new picture changes every card that shows the icon, or one card gets its own copy. */
export function IconReplace({
  icon,
  library,
  onDone,
}: {
  icon: IconView;
  library: IconLibraryState;
  onDone: () => void;
}) {
  const [file, setFile] = useState<IconFile | null>(null);
  const [only, setOnly] = useState('');
  const id = `icon-replace-${icon.id}`;

  async function pick([chosen]: File[]) {
    const files = await readIconFiles([chosen!]);
    if (!files) return library.fail(t('apiError.icon-batch-too-large'));
    library.clearError();
    setFile(files[0]!);
  }

  async function apply() {
    if (!file) return;
    const card = icon.uses.find((use) => String(use.id) === only);
    if (!card) {
      if (await library.update(icon.id, { file })) onDone();
      return;
    }
    const candidates = await library.inspect([file]);
    const [candidate] = candidates ?? [];
    if (!candidate) return;
    if (candidate.status === 'rejected')
      return library.fail(t(`iconLibrary.reason.${candidate.reason ?? 'invalid'}`));
    const name = copyName(icon, card.name, library.icons ?? []);
    if (await library.add([file], [{ key: candidate.key, name, assignTo: card.id }])) onDone();
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm">
        {icon.uses.length > 0
          ? t('iconLibrary.affects', { cards: icon.uses.map((use) => use.name).join(', ') })
          : t('iconLibrary.unused')}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <FileButton
          label={t('iconLibrary.newPicture')}
          accept={ICON_ACCEPT}
          disabled={library.busy}
          onFiles={(files) => void pick(files)}
        >
          <Replace data-icon="inline-start" />
        </FileButton>
        {file && <span className="truncate text-sm">{file.name}</span>}
      </div>
      {icon.uses.length > 1 && (
        <Field>
          <FieldLabel htmlFor={id}>{t('iconLibrary.scope')}</FieldLabel>
          <FormSelect id={id} value={only} onChange={(event) => setOnly(event.target.value)}>
            <FormSelectOption value="">{t('iconLibrary.scopeAll')}</FormSelectOption>
            {icon.uses.map((use) => (
              <FormSelectOption key={use.id} value={String(use.id)}>
                {t('iconLibrary.scopeOne', { card: use.name })}
              </FormSelectOption>
            ))}
          </FormSelect>
          {only && <FieldDescription>{t('iconLibrary.copyHint')}</FieldDescription>}
        </Field>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" className="pointer-coarse:h-11" onClick={onDone}>
          {t('iconLibrary.cancel')}
        </Button>
        <Button
          type="button"
          className="pointer-coarse:h-11"
          disabled={!file || library.busy}
          onClick={() => void apply()}
        >
          {only ? t('iconLibrary.saveCopy') : t('iconLibrary.replaceApply')}
        </Button>
      </div>
    </div>
  );
}
