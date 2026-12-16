/** The library of pictures kept for reuse: their order and the name given to each. */
import { isRecordObject } from './appearance.js';
import { ASSET_ID } from './appearance-theme.js';

export const LIBRARY_MAX = 200;
export const WALLPAPER_LABEL_MAX = 80;

export type LibraryEntry = { id: string; label: string };

function parseEntry(input: unknown): LibraryEntry | null {
  if (!isRecordObject(input) || Object.keys(input).length !== 2) return null;
  const { id, label } = input;
  if (typeof id !== 'string' || !ASSET_ID.test(id) || typeof label !== 'string') return null;
  const name = label.trim();
  // Control characters have no place in a name shown in lists.
  if (name.length > WALLPAPER_LABEL_MAX || /\p{Cc}/u.test(name)) return null;
  return { id, label: name };
}

/** Parses an untrusted library, in order and without repeated pictures. */
export function parseLibrary(input: unknown): LibraryEntry[] | null {
  if (!Array.isArray(input) || input.length > LIBRARY_MAX) return null;
  const entries = input.map((entry) => parseEntry(entry));
  if (!entries.every((entry) => entry !== null)) return null;
  return new Set(entries.map((entry) => entry.id)).size === entries.length ? entries : null;
}
