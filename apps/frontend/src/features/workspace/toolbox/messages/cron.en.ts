/** Cron explainer copy. English defines the keys. */
export const en = {
  'tools.cron.title': 'Cron explainer',
  'tools.cron.description':
    'Show the next times a five-field schedule would occur. Nothing is saved or run.',
  'tools.cron.keywords': 'cron schedule heartbeat agenda fuso timezone occurrence',
  'tools.cron.expression': 'Schedule',
  'tools.cron.zone': 'Time zone',
  'tools.cron.after': 'Reference time',
  'tools.cron.now': 'Use the current time',
  'tools.cron.example':
    '0 9 15 * 1 in UTC, after 2026-12-01T00:00:00Z, next occurs at 2026-12-07T09:00:00Z.',
  'tools.cron.grammar':
    'Fields, in order: minute, hour, day of month, month, weekday. Sunday is 0 and Saturday is 6. A comma is a list (1,15), a hyphen is a range (1-5) and a slash is a step (*/15).',
  'tools.cron.unsupported':
    'Names such as MON or JAN, a seconds field and macros such as @daily are not part of the heartbeat grammar.',
  'tools.cron.either':
    'Both the day of month and the weekday are restricted, so a date matches when either one does. Homora heartbeats use this same rule.',
  'tools.cron.limits':
    'The expression is limited to 200 characters. Five occurrences are shown, and only inside the 366-day heartbeat horizon. The reference time needs an explicit UTC offset.',
  'tools.cron.local': 'Local time',
  'tools.cron.offset': 'UTC offset',
  'tools.cron.utc': 'UTC',
  'tools.cron.field.minute': 'minute',
  'tools.cron.field.hour': 'hour',
  'tools.cron.field.day': 'day of month',
  'tools.cron.field.month': 'month',
  'tools.cron.field.weekday': 'weekday',
  'tools.cron.error.empty': 'Enter a five-field schedule, such as 0 9 * * 1.',
  'tools.cron.error.tooLong': 'That schedule is longer than 200 characters.',
  'tools.cron.error.macro':
    'Macros such as @daily are not supported. Write the five numeric fields.',
  'tools.cron.error.seconds':
    'A seconds field is not supported. Use minute, hour, day, month and weekday.',
  'tools.cron.error.name':
    'Month and weekday names are not supported. Use numbers, with Sunday as 0.',
  'tools.cron.error.fields': 'Use exactly five fields separated by spaces.',
  'tools.cron.error.field': 'The {field} field is not a numeric list, range or step.',
  'tools.cron.error.zone': 'Choose an IANA time zone, such as UTC or America/Sao_Paulo.',
  'tools.cron.error.horizon': 'No occurrence falls inside the 366-day horizon.',
  'tools.cron.error.clock': 'Enter the reference time in UTC, such as 2026-12-01T00:00:00Z.',
} as const;
