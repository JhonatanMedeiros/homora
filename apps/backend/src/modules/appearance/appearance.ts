import type { DatabaseSync } from 'node:sqlite';
import { eq } from 'drizzle-orm';
import { appSettings, syncDatabase } from '@homora/db';
import {
  APPEARANCE_KEY,
  DEFAULT_APPEARANCE,
  parseAppearance,
  resolveAppearance,
  settingsOf,
  themeExists,
  type Appearance,
  type AppearanceState,
  type AssetFacts,
} from '@homora/shared';
import { readSetting, writeSetting } from '../../core/app-settings.js';
import { assetFacts } from './asset-store.js';
import { createPageAppearanceStore } from './page-appearance-store.js';
import { createThemeStore } from './themes-store.js';

const REVISION_KEY = 'appearance_revision';
const ACTIVE_THEME_KEY = 'appearance_theme';

/**
 * Instance-wide appearance: the own look stored as one JSON value in `app_settings`, the themes and
 * which one is chosen. Whatever is stored is validated again on read: a damaged or outdated value
 * falls back to the default look instead of breaking the page.
 */
export function createAppearance(sqlite: DatabaseSync) {
  const themes = createThemeStore(sqlite);
  const pages = createPageAppearanceStore(sqlite);
  const revision = () => Number(readSetting(sqlite, REVISION_KEY) ?? 0) || 0;
  /** Every write moves the revision, so an editor holding an older one cannot overwrite it. */
  const touch = () => writeSetting(sqlite, REVISION_KEY, String(revision() + 1));
  const remove = (key: string) =>
    syncDatabase(sqlite).delete(appSettings).where(eq(appSettings.key, key)).run();

  /** The own look, whether or not a theme is in use. */
  function get(): Appearance {
    const value = readSetting(sqlite, APPEARANCE_KEY);
    if (value === undefined) return DEFAULT_APPEARANCE;
    try {
      return parseAppearance(JSON.parse(value)) ?? DEFAULT_APPEARANCE;
    } catch {
      // Corrupt saved JSON falls back to the defaults; the next save rewrites it.
      return DEFAULT_APPEARANCE;
    }
  }

  /** The measured facts of a picture, including the background an earlier release wrote. */
  function lookup(id: string): AssetFacts | undefined {
    const stored = assetFacts(sqlite, id);
    if (stored) return stored;
    // That background has no row: its facts are in the own look itself.
    const image = get().image;
    if (image?.name !== `${id}.webp`) return undefined;
    const { average, width, height, bytes, originalBytes } = image;
    return { id, average, width, height, bytes, originalBytes };
  }

  function state(): AppearanceState {
    const local = themes.list();
    const chosen = readSetting(sqlite, ACTIVE_THEME_KEY) ?? null;
    const current = {
      own: settingsOf(get()),
      activeThemeId: null,
      themes: local,
      pages: pages.list(),
    };
    return {
      ...current,
      activeThemeId: chosen !== null && themeExists(current, chosen) ? chosen : null,
    };
  }

  return {
    themes,
    pages,
    revision,
    get,
    lookup,
    state,
    /** The look every screen shows: the chosen theme, or else the own look. */
    effective(): Appearance {
      const current = state();
      return current.activeThemeId === null ? get() : resolveAppearance(current, lookup);
    },
    /** One write, one step of the revision. Without `own`, the own look stays as it is. */
    save({ own, activeThemeId }: { own?: Appearance; activeThemeId: string | null }) {
      if (own) writeSetting(sqlite, APPEARANCE_KEY, JSON.stringify(own));
      if (activeThemeId === null) remove(ACTIVE_THEME_KEY);
      else writeSetting(sqlite, ACTIVE_THEME_KEY, activeThemeId);
      touch();
    },
    /** Back to the shipped look. Themes are kept, to be chosen again. */
    reset() {
      remove(APPEARANCE_KEY);
      remove(ACTIVE_THEME_KEY);
      touch();
    },
  };
}

export type AppearanceStore = ReturnType<typeof createAppearance>;
