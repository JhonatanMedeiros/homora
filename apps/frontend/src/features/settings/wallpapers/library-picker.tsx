import type { LibraryEntry } from '@homora/shared';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { SettingRow } from '@/components/setting-row';
import { t } from '@/i18n';
import { entryName } from './names';

/** Reuses a picture that is already in the library. */
export function LibraryPicker({
  library,
  value,
  onChoose,
}: {
  library: readonly LibraryEntry[];
  value: string;
  onChoose: (asset: string) => void;
}) {
  const listed = library.some((entry) => entry.id === value) ? value : '';
  return (
    <SettingRow label={t('wallpapers.fromLibrary')}>
      <FormSelect
        aria-label={t('wallpapers.fromLibrary')}
        className="sm:w-56"
        value={listed}
        onChange={(event) => {
          if (event.target.value) onChoose(event.target.value);
        }}
      >
        <FormSelectOption value="">{t('wallpapers.fromLibraryNone')}</FormSelectOption>
        {library.map((entry) => (
          <FormSelectOption key={entry.id} value={entry.id}>
            {entryName(library, entry.id)}
          </FormSelectOption>
        ))}
      </FormSelect>
    </SettingRow>
  );
}
