/**
 * How this browser picks light or dark: fixed, following the system, or at chosen times of the
 * day in the browser's own time zone. Pure rules; `index.html` repeats them before the first paint.
 */
export type Theme = 'light' | 'dark';
export const THEME_MODES = ['light', 'dark', 'system', 'schedule'] as const;
export type ThemeMode = (typeof THEME_MODES)[number];

/** `HH:MM` at which each theme starts. */
export type ThemeSchedule = Record<Theme, string>;
export const DEFAULT_SCHEDULE: ThemeSchedule = { light: '07:00', dark: '19:00' };

/** A manual switch while the theme is automatic: it lasts until the automatic choice moves on. */
export type ThemeOverride = { theme: Theme; base: Theme; until: number | null };

const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;
export const minutesOf = (time: string): number | null => {
  const match = TIME.exec(time);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
};

export function parseSchedule(value: string | null): ThemeSchedule {
  try {
    const { light, dark } = JSON.parse(value ?? '') as Partial<ThemeSchedule>;
    const valid = minutesOf(light ?? '') !== null && minutesOf(dark ?? '') !== null;
    return valid && light !== dark ? { light: light!, dark: dark! } : DEFAULT_SCHEDULE;
  } catch {
    return DEFAULT_SCHEDULE;
  }
}

/** The theme of a moment. The light period may run past midnight. */
export function scheduledTheme(schedule: ThemeSchedule, date: Date): Theme {
  const now = date.getHours() * 60 + date.getMinutes();
  const light = minutesOf(schedule.light)!;
  const dark = minutesOf(schedule.dark)!;
  const inLight = light < dark ? now >= light && now < dark : now >= light || now < dark;
  return inLight ? 'light' : 'dark';
}

/** The next moment the schedule switches, by the clock on the wall (daylight saving included). */
export function nextSwitch(schedule: ThemeSchedule, date: Date): number {
  const moments = [schedule.light, schedule.dark].flatMap((time) => {
    const minutes = minutesOf(time)!;
    return [0, 1].map((day) => {
      const at = new Date(date);
      at.setDate(at.getDate() + day);
      at.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
      return at.getTime();
    });
  });
  return Math.min(...moments.filter((at) => at > date.getTime()));
}

/** The theme to show, and whether a stored override still applies. */
export function resolveTheme(input: {
  mode: ThemeMode;
  schedule: ThemeSchedule;
  system: Theme;
  override: ThemeOverride | null;
  date: Date;
}): { theme: Theme; overridden: boolean } {
  const { mode, override } = input;
  if (mode === 'light' || mode === 'dark') return { theme: mode, overridden: false };
  const base = mode === 'system' ? input.system : scheduledTheme(input.schedule, input.date);
  const applies =
    override !== null &&
    override.base === base &&
    (override.until === null || input.date.getTime() < override.until);
  return applies ? { theme: override.theme, overridden: true } : { theme: base, overridden: false };
}
