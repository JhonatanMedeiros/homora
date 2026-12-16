import { rekeyWatched } from '../features/notifications/changes';
import { readText, writeText } from './files';

export const WATCHED_FILE = 'watched.json';

/** Versions before pairing ids filed what the notifications had seen under the address. */
export function adoptWatched(url: string, pairing: string) {
  const moved = rekeyWatched(readText(WATCHED_FILE), url, pairing);
  if (moved) writeText(WATCHED_FILE, moved);
}
