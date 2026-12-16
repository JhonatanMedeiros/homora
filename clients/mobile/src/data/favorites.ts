import { parseFavorites, rekeyFavorites, serializeFavorites } from './favorite-ids';
import { readText, removeFile, writeText } from './files';

const FILE = 'favorites.json';

export const loadFavorites = (pairing: string) => parseFavorites(readText(FILE), pairing);

export const saveFavorites = (pairing: string, ids: readonly number[] | null) =>
  writeText(FILE, serializeFavorites(readText(FILE), pairing, ids));

/** Versions before pairing ids filed the favorites under the address. */
export function adoptFavorites(url: string, pairing: string) {
  const moved = rekeyFavorites(readText(FILE), url, pairing);
  if (moved) writeText(FILE, moved);
}

export const clearFavorites = () => removeFile(FILE);
