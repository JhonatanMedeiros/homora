/**
 * Favorites chosen on this phone, kept by pairing because ids mean nothing elsewhere. Earlier
 * releases kept them by address, and the first ones for a single server; both are still read.
 */
type Choices = Record<string, number[]>;

const ids = (value: unknown) =>
  Array.isArray(value) ? value.filter((id): id is number => typeof id === 'number') : null;

function read(text: string | null): Choices {
  let value: { url?: unknown; ids?: unknown; servers?: unknown } | null;
  try {
    value = JSON.parse(text ?? 'null') as typeof value;
  } catch {
    return {};
  }
  const entries =
    typeof value?.url === 'string'
      ? [[value.url, value.ids] as const]
      : Object.entries((value?.servers as object | undefined) ?? {});
  return Object.fromEntries(
    entries.flatMap(([key, list]) => {
      const chosen = ids(list);
      return chosen ? [[key, chosen]] : [];
    }),
  );
}

/** The stored text with the choice of one server changed, or forgotten when it is null. */
export function serializeFavorites(
  text: string | null,
  key: string,
  chosen: readonly number[] | null,
) {
  const { [key]: _previous, ...others } = read(text);
  return JSON.stringify({ servers: chosen ? { ...others, [key]: chosen } : others });
}

/** Null while the person has chosen nothing for this server: the pins of the web are used. */
export const parseFavorites = (text: string | null, key: string): number[] | null =>
  read(text)[key] ?? null;

/** The stored text with a choice moved to another key, or null when there is nothing to move. */
export function rekeyFavorites(text: string | null, from: string, to: string): string | null {
  const chosen = parseFavorites(text, from);
  return chosen ? serializeFavorites(serializeFavorites(text, from, null), to, chosen) : null;
}
