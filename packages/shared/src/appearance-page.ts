/**
 * What a page changes about the look. Only the explicit differences are kept, so whatever a page
 * does not override keeps following its theme or the installation default.
 */
import { isRecordObject, type Appearance } from './appearance.js';
import {
  DEFAULT_THEME_SETTINGS,
  parseThemeSettings,
  type ThemeSettings,
  type WallpaperChoice,
} from './appearance-theme.js';
import type { WallpaperPlan } from './appearance-wallpaper-plan.js';

export const OVERRIDE_FIELDS = [
  'accent',
  'background',
  'cardOpacity',
  'blur',
  'blurStrength',
  'surface',
  'border',
  'radius',
  'spacing',
  'wallpaper',
] as const;
export type OverrideField = (typeof OVERRIDE_FIELDS)[number];

type Optional<K extends keyof ThemeSettings> = NonNullable<ThemeSettings[K]> | 'default';

export type PageOverrides = Partial<{
  accent: Pick<ThemeSettings, 'accent' | 'customAccent'>;
  background: Pick<ThemeSettings, 'background' | 'customBackground'>;
  cardOpacity: number;
  blur: boolean;
  blurStrength: Optional<'blurStrength'>;
  surface: Optional<'surface'>;
  border: Optional<'border'>;
  radius: Optional<'radius'>;
  spacing: Optional<'spacing'>;
  wallpaper: WallpaperChoice | null;
}>;

export type PageAppearance = {
  pageId: number;
  /** A theme this page uses instead of the installation default. */
  themeId: string | null;
  overrides: PageOverrides;
  /** A wallpaper schedule of this page, used instead of the installation's. */
  plan?: WallpaperPlan;
};

export const isInherited = (page: Pick<PageAppearance, 'themeId' | 'overrides' | 'plan'>) =>
  page.themeId === null && Object.keys(page.overrides).length === 0 && !page.plan;

export const isPageId = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0;

/** The field a settings key belongs to: the colors of a choice travel with it. */
export function overrideField(key: keyof ThemeSettings): OverrideField {
  if (key === 'customAccent') return 'accent';
  return key === 'customBackground' ? 'background' : key;
}

export function fieldValue<F extends OverrideField>(
  settings: ThemeSettings,
  field: F,
): PageOverrides[F];
export function fieldValue(settings: ThemeSettings, field: OverrideField): unknown {
  if (field === 'accent') return { accent: settings.accent, customAccent: settings.customAccent };
  if (field === 'background')
    return settings.background === 'custom'
      ? { background: settings.background, customBackground: settings.customBackground }
      : { background: settings.background };
  if (field === 'cardOpacity' || field === 'blur' || field === 'wallpaper') return settings[field];
  return settings[field] ?? 'default';
}

/** `settings` with the values of some fields replaced; what is not valid gives null. */
function replaced(settings: ThemeSettings, overrides: Record<string, unknown>) {
  const next: Record<string, unknown> = { ...settings };
  for (const [field, value] of Object.entries(overrides)) {
    if (field === 'accent' || field === 'background') {
      if (!isRecordObject(value)) return null;
      if (field === 'background') delete next.customBackground;
      Object.assign(next, value);
    } else next[field] = value;
  }
  return parseThemeSettings(next);
}

export const applyOverrides = (base: ThemeSettings, overrides: PageOverrides): ThemeSettings =>
  replaced(base, overrides) ?? base;

/** Parses untrusted overrides into canonical ones. */
export function parsePageOverrides(input: unknown): PageOverrides | null {
  if (!isRecordObject(input)) return null;
  const overrides: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    const field = OVERRIDE_FIELDS.find((known) => known === key);
    if (!field) return null;
    if (field === 'accent' || field === 'background') {
      const allowed =
        field === 'accent' ? ['accent', 'customAccent'] : ['background', 'customBackground'];
      if (!isRecordObject(value) || !Object.keys(value).every((part) => allowed.includes(part)))
        return null;
    }
    // Each field is judged on the shipped look, so one cannot vouch for another.
    const parsed = replaced(DEFAULT_THEME_SETTINGS, { [field]: value });
    if (!parsed) return null;
    overrides[field] = fieldValue(parsed, field);
  }
  return overrides as PageOverrides;
}

/** The pages whose look is not the installation's, ready for a screen to paint. */
export type PageLooks = Record<string, Appearance>;
