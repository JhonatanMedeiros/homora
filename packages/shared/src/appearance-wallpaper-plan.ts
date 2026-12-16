/**
 * A wallpaper plan: ordered rules that say which library picture to show when, and the picture
 * for when none applies. This is the stored shape and its parser; `appearance-wallpaper-schedule`
 * decides what a plan shows at a given moment.
 */
import { isRecordObject } from './appearance.js';
import { parseWallpaperChoice, type WallpaperChoice } from './appearance-theme.js';

export const PLAN_RULES_MAX = 20;
export const RULE_WALLPAPERS_MAX = 10;
export const ROTATION_MIN_MINUTES = 5;
export const ROTATION_MAX_MINUTES = 1440;
/** The shortest a time window, or the gap it leaves in a day, may be. */
export const WINDOW_MIN_MINUTES = 5;
export const BROWSER_TIME_ZONE = 'browser';

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
export type Season = (typeof SEASONS)[number];
export const DAYLIGHT_PHASES = ['day', 'night'] as const;
export type DaylightPhase = (typeof DAYLIGHT_PHASES)[number];
export const HEMISPHERES = ['north', 'south'] as const;
export type Hemisphere = (typeof HEMISPHERES)[number];
/** The conditions a rule can name; each covers the related codes a weather provider reports. */
export const WEATHER_GROUPS = ['clear', 'cloudy', 'fog', 'rain', 'snow', 'thunderstorm'] as const;
export type WeatherGroup = (typeof WEATHER_GROUPS)[number];

export type WallpaperCondition =
  | { type: 'always' }
  /** `HH:MM`, start included and end excluded; `days` are 0 (Sunday) to 6, when it starts. */
  | { type: 'time'; from: string; to: string; days?: number[] }
  | { type: 'daylight'; phase: DaylightPhase }
  | { type: 'season'; season: Season }
  /** The sky a current weather reading reports. */
  | { type: 'sky'; sky: WeatherGroup[] };

export type WallpaperRule = {
  when: WallpaperCondition;
  wallpapers: WallpaperChoice[];
  /** Present exactly when the rule has more than one picture to rotate through. */
  everyMinutes?: number;
};

export type WallpaperPlan = {
  rules: WallpaperRule[];
  /** Shown when no rule applies; null keeps the wallpaper of the look itself. */
  fallback: WallpaperChoice | null;
  /** An IANA zone, or the one of the browser that shows the dashboard. */
  timeZone: string;
  hemisphere: Hemisphere;
  /** The local day, used when no weather reading says whether it is day. */
  dayStart: string;
  dayEnd: string;
  /** The weather widget whose readings the weather and daylight rules may use. */
  weatherWidgetId?: number;
};

const CLOCK_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export const clockMinutes = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** A window long enough, in and out, not to flash by. It may cross midnight. */
export function isTimeWindow(from: unknown, to: unknown): boolean {
  if (typeof from !== 'string' || typeof to !== 'string') return false;
  if (!CLOCK_TIME.test(from) || !CLOCK_TIME.test(to)) return false;
  const length = (clockMinutes(to) - clockMinutes(from) + 1440) % 1440;
  return length >= WINDOW_MIN_MINUTES && length <= 1440 - WINDOW_MIN_MINUTES;
}

/** The day must start before it ends, both within one calendar day. */
export const isDaylightWindow = (from: unknown, to: unknown) =>
  isTimeWindow(from, to) && clockMinutes(String(from)) < clockMinutes(String(to));

export function isTimeZone(value: unknown): value is string {
  if (value === BROWSER_TIME_ZONE) return true;
  if (typeof value !== 'string' || value.length > 64 || !/^[A-Za-z]/.test(value)) return false;
  try {
    return Boolean(new Intl.DateTimeFormat('en-US', { timeZone: value }));
  } catch {
    return false;
  }
}

const exactKeys = (input: Record<string, unknown>, keys: string[], optional: string[] = []) =>
  keys.every((key) => key in input) &&
  Object.keys(input).every((key) => keys.includes(key) || optional.includes(key));

/** A sorted list without repeats, out of a fixed set of values. */
function subset<T>(value: unknown, allowed: readonly T[]): T[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > allowed.length) return null;
  const chosen = allowed.filter((item) => value.includes(item));
  return chosen.length === value.length ? chosen : null;
}

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const;

type ConditionParser = (input: Record<string, unknown>) => WallpaperCondition | null;

const CONDITIONS: Record<WallpaperCondition['type'], ConditionParser> = {
  always: (input) => (exactKeys(input, ['type']) ? { type: 'always' } : null),
  time: (input) => {
    const { from, to } = input;
    if (!exactKeys(input, ['type', 'from', 'to'], ['days']) || !isTimeWindow(from, to)) return null;
    const window = { type: 'time' as const, from: String(from), to: String(to) };
    if (input.days === undefined) return window;
    const days = subset<number>(input.days, WEEKDAYS);
    if (!days) return null;
    return days.length === WEEKDAYS.length ? window : { ...window, days };
  },
  daylight: (input) => {
    const phase = DAYLIGHT_PHASES.find((item) => item === input.phase);
    return phase && exactKeys(input, ['type', 'phase']) ? { type: 'daylight', phase } : null;
  },
  season: (input) => {
    const season = SEASONS.find((item) => item === input.season);
    return season && exactKeys(input, ['type', 'season']) ? { type: 'season', season } : null;
  },
  sky: (input) => {
    const sky = subset<WeatherGroup>(input.sky, WEATHER_GROUPS);
    return sky && exactKeys(input, ['type', 'sky']) ? { type: 'sky', sky } : null;
  },
};

function parseCondition(input: unknown): WallpaperCondition | null {
  if (!isRecordObject(input)) return null;
  const { type } = input;
  if (typeof type !== 'string' || !Object.hasOwn(CONDITIONS, type)) return null;
  return CONDITIONS[type as WallpaperCondition['type']](input);
}

const isRotation = (value: unknown): value is number =>
  typeof value === 'number' &&
  Number.isInteger(value) &&
  value >= ROTATION_MIN_MINUTES &&
  value <= ROTATION_MAX_MINUTES;

export function parseWallpaperRule(input: unknown): WallpaperRule | null {
  if (!isRecordObject(input) || !exactKeys(input, ['when', 'wallpapers'], ['everyMinutes']))
    return null;
  const when = parseCondition(input.when);
  const { wallpapers, everyMinutes } = input;
  if (!when || !Array.isArray(wallpapers)) return null;
  if (wallpapers.length === 0 || wallpapers.length > RULE_WALLPAPERS_MAX) return null;
  const choices = wallpapers.map((choice) => parseWallpaperChoice(choice));
  if (!choices.every((choice) => choice !== null)) return null;
  if (choices.length === 1)
    return everyMinutes === undefined ? { when, wallpapers: choices } : null;
  return isRotation(everyMinutes) ? { when, wallpapers: choices, everyMinutes } : null;
}

/** Parses an untrusted plan into a canonical one. */
export function parseWallpaperPlan(input: unknown): WallpaperPlan | null {
  const keys = ['rules', 'fallback', 'timeZone', 'hemisphere', 'dayStart', 'dayEnd'];
  if (!isRecordObject(input) || !exactKeys(input, keys, ['weatherWidgetId'])) return null;
  const { rules, fallback, timeZone, dayStart, dayEnd, weatherWidgetId } = input;
  if (!Array.isArray(rules) || rules.length === 0 || rules.length > PLAN_RULES_MAX) return null;
  const parsed = rules.map((rule) => parseWallpaperRule(rule));
  if (!parsed.every((rule) => rule !== null)) return null;
  const choice = fallback === null ? null : parseWallpaperChoice(fallback);
  if (fallback !== null && !choice) return null;
  const hemisphere = HEMISPHERES.find((item) => item === input.hemisphere);
  if (!hemisphere || !isTimeZone(timeZone) || !isDaylightWindow(dayStart, dayEnd)) return null;
  const widget = weatherWidgetId;
  if (widget !== undefined && !(Number.isSafeInteger(widget) && Number(widget) > 0)) return null;
  return {
    rules: parsed,
    fallback: choice,
    timeZone,
    hemisphere,
    dayStart: String(dayStart),
    dayEnd: String(dayEnd),
    ...(widget === undefined ? {} : { weatherWidgetId: Number(widget) }),
  };
}

/** Every picture a plan may show. */
export const planChoices = (plan: WallpaperPlan): WallpaperChoice[] => [
  ...plan.rules.flatMap((rule) => rule.wallpapers),
  ...(plan.fallback ? [plan.fallback] : []),
];
