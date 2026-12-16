import {
  ACCENT_PRESETS,
  BACKGROUND_PRESETS,
  parseThemeSettings,
  surfacesFor,
  appearanceOf,
  type CustomBackground,
  type ThemeSettings,
} from '@homora/shared';

/** The two colours a custom gradient starts from: what the screen already shows. */
export function startingGradient(settings: ThemeSettings): CustomBackground {
  const appearance = appearanceOf(settings, (id) => new Map<string, never>().get(id));
  const stops = (theme: 'light' | 'dark'): [string, string] => {
    const preset =
      settings.background === 'custom' ? null : BACKGROUND_PRESETS[settings.background]?.[theme];
    const page = surfacesFor(appearance, theme).background;
    return [preset?.[0] ?? page, preset?.[1] ?? page];
  };
  return { light: stops('light'), dark: stops('dark') };
}

/**
 * Applies a change to theme settings and returns them in the canonical form that is compared and
 * saved. A choice that needs a colour gets one, and a colour that no longer applies is dropped.
 */
export function patchSettings(
  current: ThemeSettings,
  patch: Partial<Record<keyof ThemeSettings, unknown>>,
): ThemeSettings {
  const next: Record<string, unknown> = { ...current, ...patch };
  if (next.accent === 'custom') next.customAccent ??= ACCENT_PRESETS.ember.light;
  else next.customAccent = null;
  if (next.background === 'custom') next.customBackground ??= startingGradient(current);
  else delete next.customBackground;
  return parseThemeSettings(next) ?? current;
}
