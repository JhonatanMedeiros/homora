import { useState } from 'react';
import { appearanceOf } from '@homora/shared';
import { t } from '@/i18n';
import { inUse, lookupIn } from '../studio/studio-session';
import type { Studio } from '../studio/use-studio';
import type { PageRow } from '@/features/workspace/home-pages/use-pages';
import { catalogEntries, type CatalogEntry } from './catalog-entries';
import { ThemeCard, type CardAction } from './theme-card';
import { ThemeCatalogToolbar } from './theme-catalog-toolbar';
import { ThemeDialogs, type CatalogDialog } from './theme-dialogs';
import { useThemeFavorites } from './theme-favorites';
import { useThemeActions } from './use-theme-actions';

type Props = {
  studio: Studio;
  pages: PageRow[];
  /** Opens a look in the editor. */
  onEdit: (id: string) => void;
  /** Runs an action that would replace the draft, after asking when there are changes. */
  guard: (action: () => void) => void;
};

export function ThemeCatalog({ studio, pages, onEdit, guard }: Props) {
  const [query, setQuery] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [dialog, setDialog] = useState<CatalogDialog | null>(null);
  const { favorites, toggle } = useThemeFavorites();
  const actions = useThemeActions(studio);
  const view = studio.view!;
  const entries = catalogEntries(view);
  const active = inUse(view);
  const pagesOn = (themeId: string) =>
    view.state.pages
      .filter((page) => page.themeId === themeId)
      .flatMap((page) => pages.find((row) => row.id === page.pageId)?.name ?? []);
  const wanted = query.trim().toLocaleLowerCase();
  const shown = entries.filter(
    (entry) =>
      entry.name.toLocaleLowerCase().includes(wanted) &&
      (!favoritesOnly || favorites.includes(entry.id)),
  );

  function act(action: CardAction, entry: CatalogEntry) {
    if (action === 'apply') return guard(() => void actions.apply(entry.id));
    if (action === 'edit') return onEdit(entry.id);
    setDialog({ kind: action, entry });
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-4">
      <div className="mx-auto flex max-w-6xl flex-col gap-4">
        <ThemeCatalogToolbar
          query={query}
          onQuery={setQuery}
          favoritesOnly={favoritesOnly}
          onFavoritesOnly={setFavoritesOnly}
          onNew={() => setDialog({ kind: 'new' })}
          onImport={() => setDialog({ kind: 'import' })}
        />
        <ul
          aria-label={t('themes.list')}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        >
          {shown.map((entry) => (
            <ThemeCard
              key={entry.id}
              entry={entry}
              appearance={appearanceOf(entry.settings, lookupIn(studio.assets))}
              inUse={entry.id === active}
              hasCss={view.themesWithCss.includes(entry.id)}
              pages={pagesOn(entry.id)}
              favorite={favorites.includes(entry.id)}
              onFavorite={() => toggle(entry.id)}
              onAction={(action) => act(action, entry)}
            />
          ))}
        </ul>
        {shown.length === 0 && (
          <p role="status" className="text-sm text-muted-foreground">
            {t('themes.none')}
          </p>
        )}
      </div>
      {dialog && (
        <ThemeDialogs
          studio={studio}
          pagesOn={pagesOn}
          dialog={dialog}
          entries={entries}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}
