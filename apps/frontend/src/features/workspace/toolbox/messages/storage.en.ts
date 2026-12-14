/** Storage converter copy. English defines the keys. */
export const en = {
  'tools.storage.title': 'Storage converter',
  'tools.storage.description': 'Convert a storage quantity between decimal and binary units.',
  'tools.storage.keywords':
    'storage bytes kilobyte kibibyte megabyte gigabyte terabyte petabyte tb tib',
  'tools.storage.quantity': 'Quantity',
  'tools.storage.unit': 'Unit',
  'tools.storage.example':
    '4 TB is 4,000,000,000,000 bytes, about 3.638 TiB. 1 KiB is 1,024 bytes and 1 kB is 1,000.',
  'tools.storage.bases':
    'Decimal units (kB, MB, GB, TB, PB) grow by 1,000. Binary units (KiB, MiB, GiB, TiB, PiB) grow by 1,024. One B is one byte in either system.',
  'tools.storage.limits':
    'Up to 40 digits, and nothing at or above 10^30 bytes. Bytes stay an exact rational number. A single separator with exactly three digits after it, such as 1.000 or 1,000, is rejected because the two languages read it differently.',
  'tools.storage.exact': 'Exact bytes',
  'tools.storage.exactDigits': 'Exact digits',
  'tools.storage.fractional': 'This quantity is not a whole number of bytes.',
  'tools.storage.rounding':
    'A value marked = is exact. A value marked ≈ is rounded to three decimal places and is not the exact amount.',
  'tools.storage.equivalents': 'Equivalents',
  'tools.storage.error.empty': 'Enter a quantity.',
  'tools.storage.error.invalid':
    'Enter a decimal number. Thousands separators belong in groups of three, and the decimal mark follows this language.',
  'tools.storage.error.ambiguous':
    'That separator could be a thousands group or three decimal places. Write the quantity so only one reading is possible.',
  'tools.storage.error.negative': 'Enter zero or a positive quantity.',
  'tools.storage.error.large': 'That quantity is larger than this converter accepts.',
  'tools.storage.error.unit': 'Choose a unit.',
} as const;
