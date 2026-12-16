import type { AlertSchedule } from '@homora/contracts';

const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Both repeated local minutes match; a skipped local minute never occurs. */
function localMinute(formatter: Intl.DateTimeFormat, at: number) {
  const parts = formatter.formatToParts(at);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value;
  return {
    day: days.indexOf(part('weekday') ?? ''),
    minute: Number(part('hour')) * 60 + Number(part('minute')),
  };
}

function includes(schedule: AlertSchedule, day: number, minute: number) {
  return schedule.windows.some(({ day: startDay, startMinute, endMinute }) => {
    if (endMinute > startMinute)
      return day === startDay && minute >= startMinute && minute < endMinute;
    return (
      (day === startDay && minute >= startMinute) ||
      (day === (startDay + 1) % 7 && minute < endMinute)
    );
  });
}

/** Returns now inside a window, otherwise its first actual UTC minute in the next two weeks. */
export function nextNotificationWindow(
  schedule: AlertSchedule | null | undefined,
  now: number,
): number {
  if (!schedule) return now;
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: schedule.timeZone,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const current = localMinute(formatter, now);
  if (includes(schedule, current.day, current.minute)) return now;
  const first = Math.floor(now / 60_000) * 60_000 + 60_000;
  for (let at = first; at <= first + 15 * 24 * 60 * 60_000; at += 60_000) {
    const local = localMinute(formatter, at);
    if (includes(schedule, local.day, local.minute)) return at;
  }
  throw new Error('No notification window found');
}
