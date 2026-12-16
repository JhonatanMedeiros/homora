import { newId } from '../ids';
import {
  DURATION_MAX,
  DURATION_MIN,
  PLAYLIST_MAX,
  type TvEntry,
  type TvProfile,
} from '../profiles/index';

/** A duration typed by someone, kept within what a screen may last. */
export const clampSeconds = (value: number) =>
  Math.min(DURATION_MAX, Math.max(DURATION_MIN, Math.round(value)));

const withPlaylist = (profile: TvProfile, playlist: TvEntry[]): TvProfile => ({
  ...profile,
  playlist,
});

export const addEntry = (profile: TvProfile, entry: TvEntry): TvProfile =>
  profile.playlist.length >= PLAYLIST_MAX
    ? profile
    : withPlaylist(profile, [...profile.playlist, entry]);

export const removeEntry = (profile: TvProfile, id: string): TvProfile =>
  withPlaylist(
    profile,
    profile.playlist.filter((entry) => entry.id !== id),
  );

export const updateEntry = (
  profile: TvProfile,
  id: string,
  change: Partial<Pick<TvEntry, 'enabled' | 'seconds'>>,
): TvProfile =>
  withPlaylist(
    profile,
    profile.playlist.map((entry) => (entry.id === id ? { ...entry, ...change } : entry)),
  );

export function duplicateEntry(profile: TvProfile, id: string): TvProfile {
  const at = profile.playlist.findIndex((entry) => entry.id === id);
  if (at < 0 || profile.playlist.length >= PLAYLIST_MAX) return profile;
  const copy = { ...profile.playlist[at]!, id: newId() };
  const next = [...profile.playlist];
  next.splice(at + 1, 0, copy);
  return withPlaylist(profile, next);
}

/** Moves an entry to a position; a position outside the list changes nothing. */
export function moveEntry(profile: TvProfile, id: string, to: number): TvProfile {
  const from = profile.playlist.findIndex((entry) => entry.id === id);
  if (from < 0 || to < 0 || to >= profile.playlist.length || from === to) return profile;
  const next = [...profile.playlist];
  next.splice(to, 0, ...next.splice(from, 1));
  return withPlaylist(profile, next);
}
