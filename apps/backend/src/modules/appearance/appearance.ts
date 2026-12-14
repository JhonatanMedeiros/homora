import type { DatabaseSync } from 'node:sqlite';
import { readSetting, writeSetting } from '../../core/app-settings.js';
import {
  APPEARANCE_KEY,
  DEFAULT_APPEARANCE,
  parseAppearance,
  type Appearance,
} from '@homora/shared';

const REVISION_KEY = 'appearance_revision';

/**
 * Instance-wide appearance, stored as one JSON value in `app_settings`. Whatever is stored is
 * validated again on read: a damaged or outdated value falls back to the default look instead
 * of breaking the page.
 */
export function createAppearance(sqlite: DatabaseSync) {
  const revision = () => Number(readSetting(sqlite, REVISION_KEY) ?? 0) || 0;
  /** Every write moves the revision, so an editor holding an older one cannot overwrite it. */
  const touch = () => writeSetting(sqlite, REVISION_KEY, String(revision() + 1));
  return {
    revision,
    get(): Appearance {
      const value = readSetting(sqlite, APPEARANCE_KEY);
      if (value === undefined) return DEFAULT_APPEARANCE;
      try {
        return parseAppearance(JSON.parse(value)) ?? DEFAULT_APPEARANCE;
      } catch {
        // Corrupt saved JSON falls back to the defaults; the next save rewrites it.
        return DEFAULT_APPEARANCE;
      }
    },
    set(appearance: Appearance) {
      writeSetting(sqlite, APPEARANCE_KEY, JSON.stringify(appearance));
      touch();
    },
    reset() {
      sqlite.prepare('DELETE FROM app_settings WHERE key=?').run(APPEARANCE_KEY);
      touch();
    },
  };
}

export type AppearanceStore = ReturnType<typeof createAppearance>;
