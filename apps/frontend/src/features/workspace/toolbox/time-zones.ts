/** IANA zones this runtime can name. An empty result still leaves UTC usable. */
export function knownTimeZones(): readonly string[] {
  if (typeof Intl.supportedValuesOf !== 'function') return ['UTC'];
  try {
    return Intl.supportedValuesOf('timeZone');
  } catch {
    return ['UTC'];
  }
}
