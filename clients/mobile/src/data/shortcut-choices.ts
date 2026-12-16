/** The launcher shortcuts chosen on this phone, in order, kept by pairing. */
export type ShortcutTarget = 'favorites' | 'incidents' | number;

export const DEFAULT_SHORTCUTS: readonly ShortcutTarget[] = ['favorites', 'incidents'];

const isTarget = (value: unknown): value is ShortcutTarget =>
  value === 'favorites' || value === 'incidents' || Number.isInteger(value);

function read(text: string | null): Record<string, ShortcutTarget[]> {
  try {
    const value = JSON.parse(text ?? 'null') as Record<string, unknown> | null;
    return Object.fromEntries(
      Object.entries(value ?? {}).flatMap(([pairing, list]) =>
        Array.isArray(list) ? [[pairing, [...new Set(list.filter((item) => isTarget(item)))]]] : [],
      ),
    );
  } catch {
    return {};
  }
}

export const parseShortcuts = (text: string | null, pairing: string): readonly ShortcutTarget[] =>
  read(text)[pairing] ?? DEFAULT_SHORTCUTS;

/** The stored text with the choice of one pairing changed, or forgotten when it is null. */
export function serializeShortcuts(
  text: string | null,
  pairing: string,
  chosen: readonly ShortcutTarget[] | null,
) {
  const { [pairing]: _previous, ...others } = read(text);
  return JSON.stringify(chosen ? { ...others, [pairing]: chosen } : others);
}
