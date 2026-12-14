/** Milliseconds JavaScript can represent as a Date. */
const DATE_MIN = -8_640_000_000_000_000n;
const DATE_MAX = 8_640_000_000_000_000n;
const OFFSET_MIN = -14 * 60;
const OFFSET_MAX = 14 * 60;
const OFFSET_STEP = 15;

export type TimeUnit = 'seconds' | 'milliseconds';

export type WallParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  millisecond: number;
};

export type ZoneView = {
  zone: string;
  offset: string;
  local: string;
  parts: WallParts;
};

export type InstantView = {
  utc: string;
  seconds: string;
  milliseconds: string;
  zone: ZoneView;
  browser: ZoneView;
};

export type OffsetChoice = { offset: string; utc: string };

export type TimestampError = 'empty' | 'invalid' | 'range' | 'zone' | 'gap' | 'overlap';

export type TimestampExplanation =
  | { ok: false; error: TimestampError; choices?: OffsetChoice[] }
  | { ok: true; view: InstantView };

/** Unix time in an explicit unit. The magnitude never decides between seconds and milliseconds. */
export function fromUnix(
  value: string,
  unit: TimeUnit,
  zone: string,
  browserZone: string,
): TimestampExplanation {
  const text = value.trim();
  if (text.length === 0) return { ok: false, error: 'empty' };
  if (text.length > 20 || !/^-?(?:0|[1-9]\d*)$/u.test(text)) return { ok: false, error: 'invalid' };
  const amount = BigInt(text);
  const milliseconds = unit === 'seconds' ? amount * 1000n : amount;
  if (milliseconds < DATE_MIN || milliseconds > DATE_MAX) return { ok: false, error: 'range' };
  return viewOf(Number(milliseconds), zone, browserZone);
}

/**
 * A wall time in `zone`. A gap has no result. A repeated local time returns its offsets and no
 * instant until `choice` is one of them.
 */
export function toUnix(
  parts: WallParts,
  zone: string,
  browserZone: string,
  choice = '',
): TimestampExplanation {
  if (!Number.isInteger(parts.year) || !calendarDate(parts) || !clockTime(parts))
    return { ok: false, error: 'invalid' };
  if (!isZone(zone) || !isZone(browserZone)) return { ok: false, error: 'zone' };
  const matches = offsets(parts, zone);
  if (matches.length === 0) return { ok: false, error: 'gap' };
  const selected =
    matches.length === 1 ? matches[0] : matches.find((item) => item.offset === choice);
  if (!selected) {
    return {
      ok: false,
      error: 'overlap',
      choices: matches.map((item) => ({
        offset: item.offset,
        utc: new Date(item.utc).toISOString(),
      })),
    };
  }
  return viewOf(selected.utc, zone, browserZone);
}

/** `2024-06-15T15:00:00` or with seconds and milliseconds. An offset belongs in the zone field. */
export function parseWall(value: string): WallParts | null {
  const match = /^(\d{4,6})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/u.exec(
    value.trim(),
  );
  if (!match) return null;
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
    hour: Number(match[4]),
    minute: Number(match[5]),
    second: Number(match[6] ?? '0'),
    millisecond: Number((match[7] ?? '').padEnd(3, '0')),
  };
}

function viewOf(milliseconds: number, zone: string, browserZone: string): TimestampExplanation {
  if (!isZone(zone) || !isZone(browserZone)) return { ok: false, error: 'zone' };
  const ms = BigInt(milliseconds);
  return {
    ok: true,
    view: {
      utc: new Date(milliseconds).toISOString(),
      seconds: formatSeconds(ms),
      milliseconds: ms.toString(10),
      zone: zoneView(milliseconds, zone),
      browser: zoneView(milliseconds, browserZone),
    },
  };
}

function offsets(parts: WallParts, zone: string): { utc: number; offset: string }[] {
  const local = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
    parts.millisecond,
  );
  const found: { utc: number; offset: string }[] = [];
  for (let minutes = OFFSET_MIN; minutes <= OFFSET_MAX; minutes += OFFSET_STEP) {
    const utc = local - minutes * 60_000;
    if (!Number.isSafeInteger(utc) || utc < Number(DATE_MIN) || utc > Number(DATE_MAX)) continue;
    const wall = zoneView(utc, zone);
    if (sameParts(wall.parts, parts)) found.push({ utc, offset: wall.offset });
  }
  return found.sort((left, right) => left.utc - right.utc);
}

function zoneView(instant: number, zone: string): ZoneView {
  const formatted = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    fractionalSecondDigits: 3,
    hourCycle: 'h23',
    timeZoneName: 'longOffset',
  }).formatToParts(instant);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    formatted.find((item) => item.type === type)?.value ?? '';
  const hour = Number(part('hour'));
  const parts: WallParts = {
    year: Number(part('year')),
    month: Number(part('month')),
    day: Number(part('day')),
    hour: hour === 24 ? 0 : hour,
    minute: Number(part('minute')),
    second: Number(part('second')),
    millisecond: Number(part('fractionalSecond') || '0'),
  };
  const offset = normalizeOffset(part('timeZoneName'));
  return { zone, offset, local: formatLocal(parts), parts };
}

function calendarDate(parts: WallParts): boolean {
  if (parts.month < 1 || parts.month > 12 || parts.day < 1 || parts.day > 31) return false;
  const probe = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  return (
    probe.getUTCFullYear() === parts.year &&
    probe.getUTCMonth() === parts.month - 1 &&
    probe.getUTCDate() === parts.day
  );
}

function clockTime(parts: WallParts): boolean {
  return (
    parts.hour >= 0 &&
    parts.hour <= 23 &&
    parts.minute >= 0 &&
    parts.minute <= 59 &&
    parts.second >= 0 &&
    parts.second <= 59 &&
    parts.millisecond >= 0 &&
    parts.millisecond <= 999 &&
    [parts.hour, parts.minute, parts.second, parts.millisecond].every((value) =>
      Number.isInteger(value),
    )
  );
}

function sameParts(left: WallParts, right: WallParts): boolean {
  return (
    left.year === right.year &&
    left.month === right.month &&
    left.day === right.day &&
    left.hour === right.hour &&
    left.minute === right.minute &&
    left.second === right.second &&
    left.millisecond === right.millisecond
  );
}

function formatSeconds(milliseconds: bigint): string {
  const sign = milliseconds < 0n ? '-' : '';
  const absolute = milliseconds < 0n ? -milliseconds : milliseconds;
  const whole = absolute / 1000n;
  const fraction = (absolute % 1000n).toString(10).padStart(3, '0').replace(/0+$/u, '');
  return fraction.length === 0
    ? `${sign}${whole.toString(10)}`
    : `${sign}${whole.toString(10)}.${fraction}`;
}

function pad(value: number, width = 2): string {
  return String(value).padStart(width, '0');
}

function formatLocal(parts: WallParts): string {
  return `${pad(parts.year, 4)}-${pad(parts.month)}-${pad(parts.day)} ${pad(parts.hour)}:${pad(parts.minute)}:${pad(parts.second)}.${pad(parts.millisecond, 3)}`;
}

function normalizeOffset(name: string): string {
  const match = /(?:GMT|UTC)([+-])(\d{1,2})(?::?(\d{2}))?/u.exec(name);
  if (!match) return 'UTC';
  const formatted = `UTC${match[1]}${(match[2] ?? '').padStart(2, '0')}:${(match[3] ?? '00').padStart(2, '0')}`;
  return formatted === 'UTC+00:00' || formatted === 'UTC-00:00' ? 'UTC' : formatted;
}

function isZone(zone: string): boolean {
  if (zone.trim().length === 0 || zone.length > 100) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone }).format(0);
    return true;
  } catch {
    return false;
  }
}
