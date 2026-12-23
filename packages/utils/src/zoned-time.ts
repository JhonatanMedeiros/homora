/** Wall-clock time in an IANA zone. An empty or unknown zone means the runtime's own. */

export type ZonedParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  weekday: number;
};

type Instant = Date | string | number;

const DAY = 86_400_000;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const formatters = new Map<string, Intl.DateTimeFormat>();

function partsFormatter(zone: string) {
  const timeZone = zone || new Intl.DateTimeFormat().resolvedOptions().timeZone;
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US-u-ca-gregory-nu-latn', {
      timeZone,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      hourCycle: 'h23',
      weekday: 'short',
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

export function zonedParts(at: Instant, zone: string): ZonedParts {
  const parts = Object.fromEntries(
    partsFormatter(zone)
      .formatToParts(new Date(at))
      .map((part) => [part.type, part.value]),
  );
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    weekday: WEEKDAYS.indexOf(parts.weekday!),
  };
}

const pad = (value: number, length = 2) => String(value).padStart(length, '0');

/** `YYYY-MM-DD` of the calendar day an instant falls on. */
export function zonedDayKey(at: Instant, zone: string): string {
  const { year, month, day } = zonedParts(at, zone);
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
}

/** Calendar arithmetic on a `YYYY-MM-DD` key; a day is not always 24 hours long. */
export function addDays(dayKey: string, days: number): string {
  return new Date(Date.parse(`${dayKey}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
}

const wallClock = (parts: Omit<ZonedParts, 'weekday'>) =>
  Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);

/** Every instant showing this wall-clock time: none in a DST gap, two when the clock repeats. */
function instantsAt(wanted: number, zone: string): number[] {
  const offsets = [wanted - DAY, wanted + DAY].map(
    (probe) => wallClock(zonedParts(probe, zone)) - probe,
  );
  return [...new Set(offsets.map((offset) => wanted - offset))]
    .filter((at) => wallClock(zonedParts(at, zone)) === wanted)
    .sort((a, b) => a - b);
}

/** The first instant of a `YYYY-MM-DDTHH:mm` value, or NaN when the clock skips that time. */
export function zonedInputToInstant(value: string, zone: string): number {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/u.test(value)) return Number.NaN;
  const wanted = Date.parse(`${value.slice(0, 16)}Z`);
  return instantsAt(wanted, zone)[0] ?? Number.NaN;
}

/** The value a `datetime-local` input takes for an instant, in the zone. */
export function toZonedInput(at: Instant, zone: string): string {
  const { hour, minute } = zonedParts(at, zone);
  return `${zonedDayKey(at, zone)}T${pad(hour)}:${pad(minute)}`;
}

/** A wall-clock time on a day. A time the clock skips moves forward to the next one that exists. */
export function zonedTimeOn(dayKey: string, hour: number, minute: number, zone: string): number {
  const wanted = Date.parse(`${dayKey}T${pad(hour)}:${pad(minute)}:00Z`);
  for (let shift = 0; shift <= 180; shift += 15) {
    const found = instantsAt(wanted + shift * 60_000, zone)[0];
    if (found !== undefined) return found;
  }
  return wanted;
}
