/**
 * Favorites chosen on this phone, kept by server because ids mean nothing elsewhere. Earlier
 * releases stored the choice of a single server, which is still read.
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
    entries.flatMap(([url, list]) => {
      const chosen = ids(list);
      return chosen ? [[url, chosen]] : [];
    }),
  );
}

/** The stored text with the choice of one server changed, or forgotten when it is null. */
export function serializeFavorites(
  text: string | null,
  url: string,
  chosen: readonly number[] | null,
) {
  const { [url]: _previous, ...others } = read(text);
  return JSON.stringify({ servers: chosen ? { ...others, [url]: chosen } : others });
}

/** Null while the person has chosen nothing for this server: the pins of the web are used. */
export const parseFavorites = (text: string | null, url: string): number[] | null =>
  read(text)[url] ?? null;
