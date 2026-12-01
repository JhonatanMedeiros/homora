import { parseFavorites, serializeFavorites } from './favorite-ids';
import { readText, removeFile, writeText } from './files';

const FILE = 'favorites.json';

export const loadFavorites = (url: string) => parseFavorites(readText(FILE), url);

export const saveFavorites = (url: string, ids: readonly number[] | null) =>
  writeText(FILE, serializeFavorites(readText(FILE), url, ids));

export const clearFavorites = () => removeFile(FILE);
