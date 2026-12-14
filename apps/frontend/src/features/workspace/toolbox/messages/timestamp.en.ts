/** Timestamp converter copy. English defines the keys. */
export const en = {
  'tools.timestamp.title': 'Timestamp converter',
  'tools.timestamp.description':
    'Convert a Unix time or a date in a time zone. The unit is always explicit.',
  'tools.timestamp.keywords':
    'timestamp unix epoch timezone date milliseconds seconds fuso horário',
  'tools.timestamp.mode': 'Conversion',
  'tools.timestamp.mode.unix': 'Unix time to a date',
  'tools.timestamp.mode.wall': 'Date to Unix time',
  'tools.timestamp.unit': 'Unit',
  'tools.timestamp.unit.seconds': 'Seconds',
  'tools.timestamp.unit.milliseconds': 'Milliseconds',
  'tools.timestamp.unix': 'Unix time',
  'tools.timestamp.wall': 'Date and time',
  'tools.timestamp.zone': 'Time zone',
  'tools.timestamp.now': 'Use the current time',
  'tools.timestamp.example':
    '15:00 on 15 June 2024 in America/Sao_Paulo is 2024-06-15T18:00:00.000Z, at UTC−03:00.',
  'tools.timestamp.limits':
    'The unit is never guessed from how large the number looks. Milliseconds stay exact. Offsets are matched every 15 minutes from UTC−14:00 to UTC+14:00. An instant JavaScript cannot represent is refused.',
  'tools.timestamp.utc': 'UTC',
  'tools.timestamp.zoned': 'Selected zone',
  'tools.timestamp.browser': 'This browser',
  'tools.timestamp.seconds': 'Unix seconds',
  'tools.timestamp.milliseconds': 'Unix milliseconds',
  'tools.timestamp.choice': 'This local time happens twice. Choose which offset to use.',
  'tools.timestamp.useOffset': 'Use {offset}',
  'tools.timestamp.error.empty': 'Enter a Unix time.',
  'tools.timestamp.error.invalid': 'That value is not a valid time.',
  'tools.timestamp.error.range': 'That instant is outside the range this browser can represent.',
  'tools.timestamp.error.zone': 'Choose an IANA time zone, such as UTC or America/Sao_Paulo.',
  'tools.timestamp.error.gap': 'That local time does not exist in this time zone.',
  'tools.timestamp.error.wall':
    'Enter a date and time such as 2024-06-15T15:00:00, without a UTC offset.',
} as const;
