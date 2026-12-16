import { sameThemeName } from '@homora/shared';
import { t } from '@/i18n';
import { savedDraft, settingsFor } from '../studio/studio-draft';
import { OWN, inUse } from '../studio/studio-session';
import type { Studio } from '../studio/use-studio';
import type { CatalogEntry } from './catalog-entries';
import { ThemeCssDialog } from './theme-css-dialog';
import { ThemeDeleteDialog } from './theme-delete-dialog';
import { ThemeExportDialog } from './theme-export-dialog';
import { ThemeImportDialog } from './theme-import-dialog';
import { ThemeNameDialog } from './theme-name-dialog';
import { useThemeActions } from './use-theme-actions';

export type CatalogDialog =
  | { kind: 'new' | 'import' }
  | { kind: 'duplicate' | 'rename' | 'delete' | 'export' | 'css'; entry: CatalogEntry };

type Props = {
  studio: Studio;
  dialog: CatalogDialog;
  entries: CatalogEntry[];
  /** The names of the pages that start from a theme. */
  pagesOn: (themeId: string) => string[];
  onClose: () => void;
};

/** The dialog the catalog has open. It closes once its write is accepted. */
export function ThemeDialogs({ studio, dialog, entries, pagesOn, onClose }: Props) {
  const actions = useThemeActions(studio);
  const view = studio.view!;
  const taken = (name: string, except?: string) =>
    view.state.themes.some((theme) => theme.id !== except && sameThemeName(theme.name, name));
  const closeWhen = (write: Promise<boolean>) => void write.then((done) => done && onClose());
  const hasCss = (id: string) => view.themesWithCss.includes(id);
  const shared = { error: studio.error, onClose };

  switch (dialog.kind) {
    case 'new':
      return (
        <ThemeNameDialog
          {...shared}
          title={t('themes.createTitle')}
          description={t('themes.createText')}
          confirm={t('themes.create')}
          initial=""
          taken={taken}
          onSubmit={(name) => {
            const current = settingsFor(view, savedDraft(view, inUse(view)));
            closeWhen(actions.create(name, current));
          }}
        />
      );
    case 'import':
      return (
        <ThemeImportDialog
          {...shared}
          taken={taken}
          onImport={(read, name) =>
            closeWhen(
              actions.create(name, read.settings, read.css === null ? {} : { css: read.css }),
            )
          }
        />
      );
    case 'duplicate': {
      const { entry } = dialog;
      return (
        <ThemeNameDialog
          {...shared}
          title={t('themes.duplicateTitle', { name: entry.name })}
          description={t('themes.createText')}
          confirm={t('themes.create')}
          initial={t('themes.copyOf', { name: entry.name }).slice(0, 40)}
          taken={taken}
          onSubmit={(name) =>
            closeWhen(
              actions.create(name, entry.settings, hasCss(entry.id) ? { cssFrom: entry.id } : {}),
            )
          }
        />
      );
    }
    case 'rename': {
      const { entry } = dialog;
      return (
        <ThemeNameDialog
          {...shared}
          title={t('themes.renameTitle', { name: entry.name })}
          confirm={t('themes.rename')}
          initial={entry.name}
          taken={(name) => taken(name, entry.id)}
          onSubmit={(name) => closeWhen(actions.rename(entry, name))}
        />
      );
    }
    case 'delete': {
      const { entry } = dialog;
      return (
        <ThemeDeleteDialog
          {...shared}
          entry={entry}
          inUse={view.state.activeThemeId === entry.id}
          pages={pagesOn(entry.id)}
          others={entries.filter((other) => other.id !== entry.id)}
          onDelete={(replacement) =>
            closeWhen(actions.remove(entry, replacement === OWN ? null : replacement))
          }
        />
      );
    }
    case 'export':
      return (
        <ThemeExportDialog
          entry={dialog.entry}
          hasCss={hasCss(dialog.entry.id)}
          onClose={onClose}
        />
      );
    case 'css':
      return <ThemeCssDialog entry={dialog.entry} onClose={onClose} />;
  }
}
