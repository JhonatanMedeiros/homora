import { addDays, zonedTimeOn } from '@homora/utils';
import type { Maintenance } from '@homora/shared';
import { dates } from '@/i18n/index';

const HOUR = 3_600_000;

/** The two periods the maintenance ruler shows, each starting a little before now. */
export const RULER_SPANS = {
  day: { before: 2 * HOUR, after: 22 * HOUR },
  week: { before: 12 * HOUR, after: 156 * HOUR },
} as const;
export type RulerSpan = keyof typeof RULER_SPANS;

export type RulerWindow = {
  window: Maintenance;
  /** Position and length as fractions of the ruler, clipped to it. */
  left: number;
  width: number;
  open: boolean;
};
export type RulerRow = { serviceId: number; windows: RulerWindow[] };

export type MaintenanceRulerView = {
  start: number;
  end: number;
  now: number;
  rows: RulerRow[];
  ticks: { at: number; position: number }[];
};

/** Midnights (week) or every sixth hour (day) of the chosen time zone, inside the ruler. */
function ticksBetween(start: number, end: number, span: RulerSpan) {
  const { dayKey, zone } = dates();
  const hours = span === 'day' ? [0, 6, 12, 18] : [0];
  const ticks: { at: number; position: number }[] = [];
  for (let day = dayKey(start); day <= dayKey(end); day = addDays(day, 1))
    for (const hour of hours) {
      const at = zonedTimeOn(day, hour, 0, zone());
      if (at >= start && at <= end) ticks.push({ at, position: (at - start) / (end - start) });
    }
  return ticks;
}

/** One row per service that has a window inside the period, soonest first. */
export function maintenanceRuler(
  windows: Maintenance[],
  now: number,
  span: RulerSpan,
): MaintenanceRulerView {
  const start = now - RULER_SPANS[span].before;
  const end = now + RULER_SPANS[span].after;
  const rows = new Map<number, RulerRow>();
  for (const window of [...windows].sort((a, b) => a.startsAt - b.startsAt)) {
    const from = Math.max(window.startsAt, start);
    const to = Math.min(window.endsAt, end);
    if (to <= from) continue;
    const row = rows.get(window.serviceId) ?? { serviceId: window.serviceId, windows: [] };
    row.windows.push({
      window,
      left: (from - start) / (end - start),
      width: (to - from) / (end - start),
      open: window.startsAt <= now && window.endsAt > now,
    });
    rows.set(window.serviceId, row);
  }
  return {
    start,
    end,
    now: (now - start) / (end - start),
    rows: [...rows.values()],
    ticks: ticksBetween(start, end, span),
  };
}

export const DAY_MINUTES = 24 * 60;
/** A stretch of one weekday, in minutes since its midnight. */
export type DaySegment = { start: number; end: number };

/**
 * Weekly notification windows as stretches per weekday (0 is Sunday). An end at or before the start
 * crosses midnight, as the backend reads it. Unfinished entries are skipped.
 */
export function weekSegments(
  windows: { day: number; startMinute: number; endMinute: number }[],
): DaySegment[][] {
  const days: DaySegment[][] = Array.from({ length: 7 }, () => []);
  const add = (day: number, start: number, end: number) => {
    if (end > start) days[day % 7]?.push({ start, end });
  };
  for (const { day, startMinute, endMinute } of windows) {
    if (Number.isNaN(startMinute) || Number.isNaN(endMinute) || startMinute === endMinute) continue;
    if (endMinute > startMinute) add(day, startMinute, endMinute);
    else {
      add(day, startMinute, DAY_MINUTES);
      add(day + 1, 0, endMinute);
    }
  }
  for (const segments of days) segments.sort((a, b) => a.start - b.start);
  return days;
}

/** The weekday and minute it is in `timeZone`, or null when the zone is not a real one. */
export function zonedMoment(timeZone: string, now: number) {
  if (!timeZone.trim()) return null;
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);
    const part = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((item) => item.type === type)?.value ?? '';
    const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(part('weekday'));
    return { day, minute: Number(part('hour')) * 60 + Number(part('minute')) };
  } catch {
    return null;
  }
}
