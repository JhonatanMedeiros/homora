import { Label } from '@homora/ui/label';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t } from '@/i18n';
import type { PageRow } from '@/features/workspace/home-pages/use-pages';
import { themeLabel } from '../themes/catalog-entries';
import { pageTarget } from './studio-draft';
import { inUse } from './studio-session';
import type { Studio } from './use-studio';

type Props = {
  studio: Studio;
  pages: PageRow[];
  /** Runs an action that would replace the draft, after asking when there are changes. */
  guard: (action: () => void) => void;
};

/** What saving the look being edited does. */
function consequence(studio: Studio) {
  if (studio.official) return t('themes.editing.official');
  return t(studio.inUse ? 'themes.editing.inUse' : 'themes.editing.unused');
}

/** Which pages start from the theme being edited, so a change to it is no surprise. */
function usedOn({ view, target, pageId }: Studio, pages: PageRow[]) {
  if (pageId !== null || !view) return '';
  const names = view.state.pages
    .filter((page) => page.themeId === target)
    .flatMap((page) => pages.find((row) => row.id === page.pageId)?.name ?? []);
  return names.length > 0 ? t('pageLook.usedOn', { names: names.join(', ') }) : '';
}

/** Which look the editor is changing: a whole look, or what one page changes. */
export function StudioTarget({ studio, pages, guard }: Props) {
  const { view, target, pageId } = studio;
  if (!view) return null;
  const look = pageId === null ? target : inUse(view);
  const localName = view.state.themes.find((theme) => theme.id === look)?.name;
  const used = usedOn(studio, pages);
  return (
    <div className="mb-4 flex flex-col gap-2 text-sm">
      <Label htmlFor="studio-target" className="font-medium">
        {t('pageLook.editing')}
      </Label>
      <FormSelect
        id="studio-target"
        aria-label={t('pageLook.editing')}
        value={target}
        onChange={(event) => {
          const next = event.target.value;
          if (next !== target) guard(() => studio.open(next));
        }}
      >
        <FormSelectOption value={look}>
          {t('pageLook.look', { name: themeLabel(look, localName) })}
        </FormSelectOption>
        {pages.map((page) => (
          <FormSelectOption key={page.id} value={pageTarget(page.id)}>
            {t('pageLook.page', { name: page.name })}
          </FormSelectOption>
        ))}
      </FormSelect>
      {pageId === null && <p className="text-muted-foreground">{consequence(studio)}</p>}
      {used && <p className="text-muted-foreground">{used}</p>}
    </div>
  );
}
