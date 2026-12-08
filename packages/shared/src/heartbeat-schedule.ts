export type HeartbeatSchedule =
  | { kind: 'interval'; intervalMs: number; anchor: number }
  | { kind: 'times'; times: string[]; timezone: string }
  | { kind: 'cron'; expression: string; timezone: string };

const MINUTE = 60_000;
const MAX_INTERVAL = 366 * 24 * 60 * MINUTE;

/** Parse a numeric five-field cron field, including lists, ranges and steps. */
function cronField(input: string, min: number, max: number): Set<number> {
  const values = new Set<number>();
  for (const part of input.split(',')) {
    const match = /^(\*|\d+(?:-\d+)?)(?:\/(\d+))?$/u.exec(part);
    if (!match) throw new Error('Invalid cron field');
    const step = match[2] === undefined ? 1 : Number(match[2]);
    const range = match[1] === '*' ? [min, max] : match[1].split('-').map(Number);
    const start = range[0];
    const end = range[1] ?? start;
    if (!Number.isSafeInteger(step) || step < 1 || start < min || end > max || start > end)
      throw new Error('Invalid cron field');
    for (let i = start; i <= end; i += step) values.add(i);
  }
  return values;
}

/** Find the next occurrence strictly after an instant. Throws for invalid or unsatisfiable schedules. */
export function nextHeartbeatOccurrence(schedule: HeartbeatSchedule, after: number): number {
  if (!Number.isSafeInteger(after)) throw new TypeError('Invalid time');
  if (schedule.kind === 'interval') {
    if (
      !Number.isSafeInteger(schedule.intervalMs) ||
      schedule.intervalMs < MINUTE ||
      schedule.intervalMs > MAX_INTERVAL ||
      !Number.isSafeInteger(schedule.anchor)
    )
      throw new Error('Invalid interval');
    const n = Math.max(0, Math.floor((after - schedule.anchor) / schedule.intervalMs) + 1);
    const next = schedule.anchor + n * schedule.intervalMs;
    if (!Number.isSafeInteger(next) || next > 8_640_000_000_000_000 || next - after > MAX_INTERVAL)
      throw new TypeError('Invalid time');
    return next;
  }

  return nextCalendarOccurrence(schedule, after);
}

function nextCalendarOccurrence(
  schedule: Exclude<HeartbeatSchedule, { kind: 'interval' }>,
  after: number,
): number {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: schedule.timezone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    hourCycle: 'h23',
    weekday: 'short',
  });
  const fields = calendarFields(schedule);
  const first = Math.floor(after / MINUTE) * MINUTE + MINUTE;
  const end = after + MAX_INTERVAL;
  for (let at = first; at <= end;) {
    const nextDay = skipUnmatchedDay(formatter, fields, at, end);
    if (nextDay !== null) {
      at = nextDay;
      continue;
    }
    const boundary = Math.min(Math.floor(at / 3_600_000) * 3_600_000 + 3_600_000, end + MINUTE);
    const last = Math.floor(Math.min(boundary - MINUTE, end) / MINUTE) * MINUTE;
    const startParts = localParts(formatter, at);
    const endParts = localParts(formatter, last);
    const continuous = localSerial(endParts) - localSerial(startParts) === last - at;
    if (
      continuous &&
      !fields.hour.has(Number(startParts.hour)) &&
      !fields.hour.has(Number(endParts.hour))
    ) {
      at = boundary;
      continue;
    }
    const startAt = at;
    const startMinute = Number(startParts.minute);
    for (; at < boundary && at <= end; at += MINUTE) {
      const expectedMinute = (startMinute + (at - startAt) / MINUTE) % 60;
      if (continuous && !fields.minute.has(expectedMinute)) continue;
      if (matchesCalendar(localParts(formatter, at), fields)) return at;
    }
  }
  throw new Error('No occurrence within the allowed interval');
}

function skipUnmatchedDay(
  formatter: Intl.DateTimeFormat,
  fields: ReturnType<typeof calendarFields>,
  at: number,
  end: number,
): number | null {
  if (at % 86_400_000 !== 0) return null;
  const dayEnd = Math.min(at + 86_400_000, end + MINUTE);
  const last = Math.floor(Math.min(dayEnd - MINUTE, end) / MINUTE) * MINUTE;
  const firstLocal = localParts(formatter, at);
  const lastLocal = localParts(formatter, last);
  const continuous = localSerial(lastLocal) - localSerial(firstLocal) === last - at;
  return continuous &&
    !calendarDateMatches(firstLocal, fields) &&
    !calendarDateMatches(lastLocal, fields)
    ? dayEnd
    : null;
}

function localParts(formatter: Intl.DateTimeFormat, at: number): Record<string, string> {
  return Object.fromEntries(formatter.formatToParts(at).map((part) => [part.type, part.value]));
}

function localSerial(parts: Record<string, string>): number {
  return Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
  );
}

function calendarDateMatches(
  parts: Record<string, string>,
  fields: ReturnType<typeof calendarFields>,
): boolean {
  const d = fields.day.has(Number(parts.day));
  const w = fields.weekday.has(
    ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday),
  );
  return (
    fields.month.has(Number(parts.month)) && (fields.dayAny ? w : fields.weekdayAny ? d : d || w)
  );
}

function matchesCalendar(
  parts: Record<string, string>,
  fields: ReturnType<typeof calendarFields>,
): boolean {
  const m = Number(parts.minute);
  const h = Number(parts.hour);
  return (
    fields.minute.has(m) &&
    fields.hour.has(h) &&
    calendarDateMatches(parts, fields) &&
    (!fields.times ||
      fields.times.has(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`))
  );
}

function calendarFields(schedule: Exclude<HeartbeatSchedule, { kind: 'interval' }>) {
  let minute: Set<number>;
  let hour: Set<number>;
  let day: Set<number>;
  let month: Set<number>;
  let weekday: Set<number>;
  let dayAny = true;
  let weekdayAny = true;
  let times: Set<string> | undefined;
  if (schedule.kind === 'times') {
    if (
      schedule.times.length === 0 ||
      schedule.times.length > 1440 ||
      schedule.times.some((value) => !/^(?:[01]\d|2[0-3]):[0-5]\d$/u.test(value))
    )
      throw new Error('Invalid times');
    times = new Set(schedule.times);
    minute = new Set(schedule.times.map((value) => Number(value.slice(3))));
    hour = new Set(schedule.times.map((value) => Number(value.slice(0, 2))));
    day = cronField('*', 1, 31);
    month = cronField('*', 1, 12);
    weekday = cronField('*', 0, 6);
  } else {
    const fields = schedule.expression.trim().split(/\s+/u);
    if (fields.length !== 5) throw new Error('Invalid cron expression');
    minute = cronField(fields[0], 0, 59);
    hour = cronField(fields[1], 0, 23);
    day = cronField(fields[2], 1, 31);
    month = cronField(fields[3], 1, 12);
    weekday = cronField(fields[4], 0, 6);
    dayAny = fields[2].startsWith('*');
    weekdayAny = fields[4].startsWith('*');
  }
  return { minute, hour, day, month, weekday, dayAny, weekdayAny, times };
}
