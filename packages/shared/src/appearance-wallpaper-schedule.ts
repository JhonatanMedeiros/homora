/**
 * What a wallpaper plan shows at a given moment. Pure and deterministic: the same plan, instant,
 * zone and weather reading always give the same picture, on every device and after any reload or
 * sleep, so nothing about the schedule has to be remembered.
 */
import type { WallpaperChoice } from './appearance-theme.js';
import {
  BROWSER_TIME_ZONE,
  clockMinutes,
  type Season,
  type WallpaperCondition,
  type WallpaperPlan,
  type WallpaperRule,
  type WeatherGroup,
} from './appearance-wallpaper-plan.js';

/** A reading a weather widget already fetched. */
export type ObservedWeather = { condition: string; isDay: boolean | null; fetchedAt: number };

/** An older reading is not trusted to describe the sky now. */
export const WEATHER_MAX_AGE_MS = 60 * 60 * 1000;

export type ScheduleContext = {
  /** Epoch milliseconds. */
  now: number;
  /** The zone of the browser, for plans that follow it. */
  browserTimeZone: string;
  weather?: ObservedWeather | null;
  /** Pictures that cannot be shown, because they are gone, failed to load or would be unreadable. */
  usable?: (choice: WallpaperChoice) => boolean;
};

export type ScheduleDecision = {
  /** Index of the winning rule; null when the fallback applies. */
  rule: number | null;
  /** Null keeps the wallpaper of the look itself. */
  wallpaper: WallpaperChoice | null;
};

const WEATHER_CODE_GROUPS: Record<string, WeatherGroup> = {
  clear: 'clear',
  'partly-cloudy': 'cloudy',
  cloudy: 'cloudy',
  fog: 'fog',
  drizzle: 'rain',
  rain: 'rain',
  'freezing-rain': 'rain',
  snow: 'snow',
  thunderstorm: 'thunderstorm',
};

export const currentWeather = ({ weather, now }: ScheduleContext) =>
  weather && now - weather.fetchedAt <= WEATHER_MAX_AGE_MS ? weather : null;

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string) {
  const known = formatters.get(timeZone);
  if (known) return known;
  const format = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
  });
  formatters.set(timeZone, format);
  return format;
}

/** The date and time a clock on the wall of `timeZone` shows. */
export function wallClock(instant: number, timeZone: string) {
  const parts: Record<string, number> = {};
  for (const { type, value } of formatter(timeZone).formatToParts(instant))
    if (type !== 'literal') parts[type] = Number(value);
  const { year, month, day, hour, minute } = parts as Record<
    'year' | 'month' | 'day' | 'hour' | 'minute',
    number
  >;
  const days = Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
  const minutes = hour * 60 + minute;
  return {
    month,
    minutes,
    /** 0 is Sunday; the first day of the epoch was a Thursday. */
    weekday: (days + 4) % 7,
    /** Minutes on this wall clock since the epoch; rotation counts on it. */
    total: days * 1440 + minutes,
  };
}

type Clock = ReturnType<typeof wallClock>;

export const planTimeZone = (plan: WallpaperPlan, browserTimeZone: string) =>
  plan.timeZone === BROWSER_TIME_ZONE ? browserTimeZone : plan.timeZone;

/** Meteorological seasons: whole months, opposite in the southern hemisphere. */
export function seasonOf(month: number, hemisphere: WallpaperPlan['hemisphere']): Season {
  const north = (['winter', 'spring', 'summer', 'autumn'] as const)[Math.floor((month % 12) / 3)]!;
  if (hemisphere === 'north') return north;
  const opposite = { winter: 'summer', summer: 'winter', spring: 'autumn', autumn: 'spring' };
  return opposite[north] as Season;
}

function inWindow(clock: Clock, when: Extract<WallpaperCondition, { type: 'time' }>) {
  const from = clockMinutes(when.from);
  const to = clockMinutes(when.to);
  const overnight = from > to;
  const inside = overnight
    ? clock.minutes >= from || clock.minutes < to
    : clock.minutes >= from && clock.minutes < to;
  if (!inside || !when.days) return inside;
  // After midnight, an overnight window still belongs to the day it started.
  const startedYesterday = overnight && clock.minutes < to;
  return when.days.includes(startedYesterday ? (clock.weekday + 6) % 7 : clock.weekday);
}

function matches(
  when: WallpaperCondition,
  plan: WallpaperPlan,
  clock: Clock,
  context: ScheduleContext,
): boolean {
  if (when.type === 'always') return true;
  if (when.type === 'time') return inWindow(clock, when);
  if (when.type === 'season') return seasonOf(clock.month, plan.hemisphere) === when.season;
  if (when.type === 'daylight') {
    const day =
      currentWeather(context)?.isDay ??
      (clock.minutes >= clockMinutes(plan.dayStart) && clock.minutes < clockMinutes(plan.dayEnd));
    return when.phase === (day ? 'day' : 'night');
  }
  const reading = currentWeather(context);
  const group = reading && WEATHER_CODE_GROUPS[reading.condition];
  return group ? when.sky.includes(group) : false;
}

function pick(rule: WallpaperRule, clock: Clock, context: ScheduleContext) {
  const choices = context.usable ? rule.wallpapers.filter(context.usable) : rule.wallpapers;
  if (choices.length === 0) return null;
  const step = rule.everyMinutes ? Math.floor(clock.total / rule.everyMinutes) : 0;
  return choices[step % choices.length]!;
}

/** The first rule that applies and has a picture to show, or else the fallback. */
export function decideWallpaper(plan: WallpaperPlan, context: ScheduleContext): ScheduleDecision {
  const clock = wallClock(context.now, planTimeZone(plan, context.browserTimeZone));
  for (const [index, rule] of plan.rules.entries()) {
    if (!matches(rule.when, plan, clock, context)) continue;
    const wallpaper = pick(rule, clock, context);
    if (wallpaper) return { rule: index, wallpaper };
  }
  const { fallback } = plan;
  const shown = fallback && (context.usable?.(fallback) ?? true) ? fallback : null;
  return { rule: null, wallpaper: shown };
}

/** Minutes until the wall clock reaches the next moment where a rule could start or stop. */
function minutesToBoundary(plan: WallpaperPlan, clock: Clock) {
  const times = [0, clockMinutes(plan.dayStart), clockMinutes(plan.dayEnd)];
  let next = 1440;
  for (const { when, everyMinutes } of plan.rules) {
    if (when.type === 'time') times.push(clockMinutes(when.from), clockMinutes(when.to));
    if (everyMinutes) next = Math.min(next, everyMinutes - (clock.total % everyMinutes));
  }
  for (const time of times) next = Math.min(next, (time - clock.minutes + 1440) % 1440 || 1440);
  return next;
}

const MINUTE = 60_000;
const HORIZON_MS = 400 * 24 * 60 * MINUTE;
const STEPS_MAX = 2000;

/**
 * When the picture will next change and to what, as far as the clock alone can tell: a new weather
 * reading can change it earlier. Null when nothing is scheduled to change.
 */
export function nextWallpaperChange(
  plan: WallpaperPlan,
  context: ScheduleContext,
  horizon = HORIZON_MS,
): { at: number; decision: ScheduleDecision } | null {
  const timeZone = planTimeZone(plan, context.browserTimeZone);
  const current = JSON.stringify(decideWallpaper(plan, context));
  // The sky is assumed to stay as it is; when the sun sets is only known from the local window.
  const reading = currentWeather(context);
  const assumed = (at: number) => reading && { ...reading, isDay: null, fetchedAt: at };
  let instant = Math.floor(context.now / MINUTE) * MINUTE;
  for (let step = 0; step < STEPS_MAX && instant - context.now < horizon; step += 1) {
    const clock = wallClock(instant, timeZone);
    const minutes = minutesToBoundary(plan, clock);
    let next = instant + minutes * MINUTE;
    // Across a daylight saving change the wall clock is an hour off what was counted.
    const drift = wallClock(next, timeZone).total - (clock.total + minutes);
    const adjusted = next - drift * MINUTE;
    if (
      drift !== 0 &&
      adjusted > instant &&
      wallClock(adjusted, timeZone).total >= clock.total + minutes
    )
      next = adjusted;
    instant = next;
    const decision = decideWallpaper(plan, { ...context, now: instant, weather: assumed(instant) });
    if (JSON.stringify(decision) !== current) return { at: instant, decision };
  }
  return null;
}
