import { FormSelect, FormSelectOption } from '@homora/ui/form-select';
import { screenEntry } from '@/features/workspace/tv/profiles/index';
import { PLAYLIST_MAX, SCREEN_IDS, type TvEntry } from '@/features/workspace/tv/profiles/index';
import { newId } from '@/features/workspace/tv/ids';
import { t } from '@/i18n';

/** Adds one of TV Mode's screens or one of the pages the profile allows. */
export function AddScreen({
  pages,
  count,
  onAdd,
}: {
  pages: { id: number; name: string }[];
  count: number;
  onAdd: (entry: TvEntry) => void;
}) {
  if (count >= PLAYLIST_MAX)
    return (
      <p className="text-sm text-muted-foreground">
        {t('tvSetup.editor.full', { max: PLAYLIST_MAX })}
      </p>
    );
  const add = (value: string) => {
    const screen = SCREEN_IDS.find((id) => id === value);
    if (screen) return onAdd(screenEntry(screen, null));
    const page = pages.find((item) => `page:${item.id}` === value);
    if (page) onAdd({ id: newId(), enabled: true, seconds: null, kind: 'page', page });
  };
  return (
    <FormSelect
      aria-label={t('tvSetup.editor.add')}
      value=""
      onChange={(event) => add(event.target.value)}
    >
      <FormSelectOption value="">{t('tvSetup.editor.add')}</FormSelectOption>
      {SCREEN_IDS.map((screen) => (
        <FormSelectOption key={screen} value={screen}>
          {t(`tv.screen.${screen}`)}
        </FormSelectOption>
      ))}
      {pages.map((page) => (
        <FormSelectOption key={page.id} value={`page:${page.id}`}>
          {t('tvSetup.editor.page', { name: page.name || String(page.id) })}
        </FormSelectOption>
      ))}
    </FormSelect>
  );
}
