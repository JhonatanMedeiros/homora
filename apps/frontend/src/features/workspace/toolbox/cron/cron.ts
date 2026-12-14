import { nextHeartbeatOccurrence } from '@homora/shared';

/** Same bound the heartbeat editor uses for a cron expression. */
export const CRON_INPUT_MAX = 200;
/** How many upcoming instants the tool shows. */
export const CRON_COUNT = 5;

const FIELDS = ['minute', 'hour', 'day', 'month', 'weekday'] as const;
export type CronFieldName = (typeof FIELDS)[number];

export type CronError =
  | 'empty'
  | 'too-long'
  | 'macro'
  | 'seconds'
  | 'name'
  | 'fields'
  | 'field'
  | 'zone'
  | 'horizon'
  | 'clock';

export type CronOccurrence = {
  utc: string;
  local: string;
  /** `UTC` or `UTC±HH:MM`. Two instants in a repeated local hour differ here. */
  offset: string;
};

export type CronExplanation =
  | { ok: false; error: CronError; field?: CronFieldName }
  | { ok: true; occurrences: CronOccurrence[]; eitherDay: boolean };

const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/u;

/**
 * Next occurrences of a numeric five-field expression, using the heartbeat calendar.
 * Names, seconds and macros are rejected before that calendar runs. Nothing is scheduled.
 */
export function explainCron(expression: string, timeZone: string, after: string): CronExplanation {
  const text = expression.trim();
  if (text.length === 0) return { ok: false, error: 'empty' };
  if (text.length > CRON_INPUT_MAX) return { ok: false, error: 'too-long' };
  if (text.includes('@')) return { ok: false, error: 'macro' };
  if (/[a-z]/iu.test(text)) return { ok: false, error: 'name' };
  const parts = text.split(/\s+/u);
  if (parts.length === 6) return { ok: false, error: 'seconds' };
  if (parts.length !== 5) return { ok: false, error: 'fields' };
  const zone = timeZone.trim();
  if (!isTimeZone(zone)) return { ok: false, error: 'zone' };
  const instant = parseInstant(after);
  if (instant === null) return { ok: false, error: 'clock' };
  const field = invalidField(parts);
  if (field) return { ok: false, error: 'field', field };
  try {
    const occurrences: CronOccurrence[] = [];
    let cursor = instant;
    for (let index = 0; index < CRON_COUNT; index += 1) {
      cursor = nextHeartbeatOccurrence({ kind: 'cron', expression: text, timezone: zone }, cursor);
      occurrences.push(formatOccurrence(cursor, zone));
    }
    const day = parts[2] ?? '*';
    const weekday = parts[4] ?? '*';
    return { ok: true, occurrences, eitherDay: !day.startsWith('*') && !weekday.startsWith('*') };
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message === 'No occurrence within the allowed interval')
      return { ok: false, error: 'horizon' };
    return { ok: false, error: 'fields' };
  }
}

export function knownTimeZones(): readonly string[] {
  if (typeof Intl.supportedValuesOf !== 'function') return ['UTC'];
  try {
    return Intl.supportedValuesOf('timeZone');
  } catch {
    return ['UTC'];
  }
}

function invalidField(parts: readonly string[]): CronFieldName | undefined {
  for (let index = 0; index < FIELDS.length; index += 1) {
    const probe = ['*', '*', '*', '*', '*'];
    probe[index] = parts[index] ?? '';
    try {
      nextHeartbeatOccurrence({ kind: 'cron', expression: probe.join(' '), timezone: 'UTC' }, 0);
    } catch (error) {
      if (error instanceof Error && error.message === 'Invalid cron field') return FIELDS[index];
    }
  }
  return undefined;
}

function isTimeZone(zone: string): boolean {
  if (zone.length === 0 || zone.length > 100) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone }).format(0);
    return true;
  } catch {
    return false;
  }
}

function parseInstant(value: string): number | null {
  const text = value.trim();
  if (!INSTANT.test(text)) return null;
  const parsed = Date.parse(text);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

function formatOccurrence(instant: number, timeZone: string): CronOccurrence {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
    timeZoneName: 'longOffset',
  }).formatToParts(instant);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';
  const hour = value('hour') === '24' ? '00' : value('hour');
  return {
    utc: new Date(instant).toISOString(),
    local: `${value('year')}-${value('month')}-${value('day')} ${hour}:${value('minute')}:${value('second')}`,
    offset: normalizeOffset(value('timeZoneName')),
  };
}

function normalizeOffset(name: string): string {
  const match = /(?:GMT|UTC)([+-])(\d{1,2})(?::?(\d{2}))?/u.exec(name);
  if (!match) return 'UTC';
  const formatted = `UTC${match[1]}${(match[2] ?? '').padStart(2, '0')}:${(match[3] ?? '00').padStart(2, '0')}`;
  return formatted === 'UTC+00:00' || formatted === 'UTC-00:00' ? 'UTC' : formatted;
}
