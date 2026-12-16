import { newId } from '../ids';
import {
  profileSchema,
  type PresetId,
  type ScreenId,
  type TvEntry,
  type TvProfile,
} from './profile';

export const screenEntry = (screen: ScreenId, seconds: number | null = null): TvEntry => ({
  id: newId(),
  kind: 'screen',
  screen,
  enabled: true,
  seconds,
});

const PLAYLISTS: Record<PresetId, [ScreenId, number | null][]> = {
  operations: [
    ['overview', 30],
    ['services', 30],
    ['infrastructure', 20],
    ['monitoring', 20],
    ['map', 30],
    ['maintenance', 15],
  ],
  ambient: [['ambient', null]],
  overview: [
    ['overview', 30],
    ['services', 30],
    ['incidents', 15],
    ['maintenance', 15],
  ],
  custom: [
    ['overview', 30],
    ['services', 30],
  ],
};

/**
 * A new profile from a preset, with its own copy of everything: changing it never touches the
 * preset or another profile. All presets start with the same safe defaults.
 */
export function presetProfile(preset: PresetId, name: string): TvProfile {
  return profileSchema.parse({
    id: newId(),
    name,
    preset,
    rotate: preset !== 'ambient',
    playlist: PLAYLISTS[preset].map(([screen, seconds]) => screenEntry(screen, seconds)),
  });
}

/** A temporary presentation of one page, with the safe defaults. It is never saved. */
export const pageProfile = (pageId: number, name: string): TvProfile =>
  profileSchema.parse({
    id: newId(),
    name,
    preset: 'custom',
    rotate: false,
    playlist: [
      { id: newId(), kind: 'page', page: { id: pageId, name: '' }, enabled: true, seconds: null },
    ],
  });
