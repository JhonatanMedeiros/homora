/** Favorites chosen on this phone, kept with their server because ids mean nothing elsewhere. */
export const serializeFavorites = (url: string, ids: readonly number[]) =>
  JSON.stringify({ url, ids });

/** Null while the person has chosen nothing for this server: the pins of the web are used. */
export function parseFavorites(text: string | null, url: string): number[] | null {
  try {
    const value = JSON.parse(text ?? 'null') as { url?: unknown; ids?: unknown } | null;
    return value?.url === url && Array.isArray(value.ids)
      ? value.ids.filter((id): id is number => typeof id === 'number')
      : null;
  } catch {
    return null;
  }
}
