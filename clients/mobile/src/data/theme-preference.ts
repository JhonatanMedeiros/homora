export const THEMES = ['system', 'light', 'dark'] as const;
export type ThemePreference = (typeof THEMES)[number];
export type Preferences = { theme: ThemePreference };

export function parsePreferences(text: string | null): Preferences {
  try {
    const theme = (JSON.parse(text ?? 'null') as { theme?: unknown } | null)?.theme;
    return { theme: THEMES.find((item) => item === theme) ?? 'system' };
  } catch {
    return { theme: 'system' };
  }
}
