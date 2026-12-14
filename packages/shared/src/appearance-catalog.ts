/**
 * The themes an installation can choose from: the official ones, which are code and can only be
 * copied, and its own.
 */
import { DEFAULT_THEME_SETTINGS, ASSET_ID, type ThemeSettings } from './appearance-theme.js';

export type Theme = { id: string; name: string; settings: ThemeSettings };

export const OFFICIAL_PREFIX = 'official:';
export const THEME_NAME_MAX = 40;
export const THEMES_MAX = 100;

const official = (slug: string, patch: Partial<ThemeSettings>) => ({
  id: `${OFFICIAL_PREFIX}${slug}`,
  settings: { ...DEFAULT_THEME_SETTINGS, ...patch },
});

/** `lamplight` is the shipped look, so there is always a safe theme to fall back to. */
export const OFFICIAL_THEMES: readonly Omit<Theme, 'name'>[] = [
  official('lamplight', {}),
  official('harbor', { accent: 'sky', background: 'ocean', surface: 'cool', radius: 'large' }),
  official('meadow', { accent: 'moss', background: 'forest', surface: 'moss' }),
  official('orchid', {
    accent: 'violet',
    background: 'dusk',
    surface: 'plum',
    cardOpacity: 85,
    blur: true,
  }),
  official('contrast', {
    accent: 'slate',
    surface: 'black',
    border: 'strong',
    radius: 'small',
  }),
];

export const isOfficialThemeId = (id: string) => OFFICIAL_THEMES.some((theme) => theme.id === id);
/** The id of a theme of this installation: 32 hex digits, chosen by whoever creates it. */
export const isThemeId = (value: unknown): value is string =>
  typeof value === 'string' && ASSET_ID.test(value);

/** A trimmed name of 1 to 40 characters without control characters, or null. */
export function parseThemeName(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const name = input.trim();
  // eslint-disable-next-line no-control-regex -- refusing control characters is the point
  return name.length > 0 && name.length <= THEME_NAME_MAX && !/[\u0000-\u001F\u007F]/.test(name)
    ? name
    : null;
}

export const sameThemeName = (a: string, b: string) =>
  a.localeCompare(b, 'en', { sensitivity: 'accent' }) === 0;
