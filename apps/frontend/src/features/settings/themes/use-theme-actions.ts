import type { ThemeSettings } from '@homora/shared';
import { OWN } from '../studio/index';
import type { Studio } from '../studio/index';
import type { CatalogEntry } from './catalog-entries';
import { newThemeId } from '../studio/index';

/** The catalog's writes. They take effect at once and keep the draft of whatever else is open. */
export function useThemeActions({ write, target }: Studio) {
  return {
    create: (name: string, settings: ThemeSettings, css: { cssFrom?: string; css?: string } = {}) =>
      write([{ type: 'create-theme', id: newThemeId(), name, settings, ...css }]),
    rename: ({ id, settings }: CatalogEntry, name: string) =>
      write([{ type: 'update-theme', id, name, settings }]),
    remove: ({ id }: CatalogEntry, replacement: string | null) =>
      write([{ type: 'delete-theme', id, replacement }]),
    apply: (id: string) =>
      write([{ type: 'set-active', themeId: id === OWN ? null : id }], {
        target: id,
        // The look that becomes active is opened as saved, not under an older draft.
        restart: id !== target,
      }),
  };
}
