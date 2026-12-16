import { describe, expect, it } from 'vitest';
import {
  DEFAULT_APPEARANCE,
  SURFACE_TONES,
  BACKGROUND_IDS,
  contrastProblems,
  parseAppearance,
  type Appearance,
} from './appearance.js';
import {
  DEFAULT_THEME_SETTINGS,
  appearanceOf,
  parseThemeSettings,
  settingsOf,
  suggestReadable,
  type AssetFacts,
} from './appearance-theme.js';

const make = (patch: Partial<Appearance>): Appearance => ({ ...DEFAULT_APPEARANCE, ...patch });
const asset: AssetFacts = {
  id: 'a'.repeat(32),
  average: '#808080',
  width: 1920,
  height: 1080,
  bytes: 1000,
  originalBytes: 2000,
};
const lookup = (id: string) => (id === asset.id ? asset : undefined);
const wallpaper = { asset: asset.id, position: 'fill' as const, dim: 60 };

describe('optional appearance fields', () => {
  it('stores nothing for a default, so an older value reads and writes unchanged', () => {
    const parsed = parseAppearance({
      ...DEFAULT_APPEARANCE,
      surface: 'default',
      border: 'default',
      radius: 'default',
      spacing: 'default',
      blurStrength: 'default',
    });
    expect(parsed).toEqual(DEFAULT_APPEARANCE);
    expect(Object.keys(parsed!)).toEqual(Object.keys(DEFAULT_APPEARANCE));
  });

  it('keeps chosen values and lowercases custom background colours', () => {
    const value = make({
      surface: 'cool',
      border: 'strong',
      radius: 'round',
      spacing: 'compact',
      blurStrength: 'soft',
      background: 'custom',
      customBackground: { light: ['#FFFFFF', '#eeeeee'], dark: ['#000000', '#111111'] },
    });
    expect(parseAppearance(value)).toEqual({
      ...value,
      customBackground: { light: ['#ffffff', '#eeeeee'], dark: ['#000000', '#111111'] },
    });
  });

  it.each([
    { surface: 'neon' },
    { border: 'none' },
    { radius: '40px' },
    { spacing: 0 },
    { blurStrength: 'max' },
    { background: 'custom' },
    { background: 'custom', customBackground: { light: ['red', '#fff'], dark: ['#000', '#111'] } },
    { customBackground: { light: ['#ffffff', '#ffffff'], dark: ['#000000', '#000000'] } },
  ])('refuses %j', (patch) => {
    expect(parseAppearance({ ...DEFAULT_APPEARANCE, ...patch })).toBeNull();
  });
});

describe('contrast with surfaces and status colours', () => {
  it('accepts every surface tone on every background at both ends of the card opacity', () => {
    for (const surface of SURFACE_TONES)
      for (const background of BACKGROUND_IDS)
        for (const cardOpacity of [60, 100]) {
          const value = parseAppearance({
            ...DEFAULT_APPEARANCE,
            surface,
            background,
            cardOpacity,
          })!;
          expect(contrastProblems(value), `${surface} ${background} ${cardOpacity}`).toEqual([]);
        }
  });

  it('refuses a background that hides the status colours', () => {
    const value = make({
      background: 'custom',
      customBackground: { light: ['#7a7a7a', '#7a7a7a'], dark: ['#000000', '#000000'] },
    });
    expect(contrastProblems(value).map((problem) => problem.code)).toContain('status');
  });
});

describe('theme settings', () => {
  it('names a picture by id and takes its facts from the server', () => {
    const settings = { ...DEFAULT_THEME_SETTINGS, wallpaper };
    const appearance = appearanceOf(settings, lookup);
    expect(appearance.image).toMatchObject({ name: `${asset.id}.webp`, average: '#808080' });
    expect(settingsOf(appearance)).toEqual(settings);
  });

  it('falls back to the background of the theme when the picture is gone', () => {
    const appearance = appearanceOf({ ...DEFAULT_THEME_SETTINGS, wallpaper }, (id) =>
      new Map<string, never>().get(id),
    );
    expect(appearance.image).toBeNull();
    expect(parseAppearance(appearance)).not.toBeNull();
  });

  it.each([
    { version: 2 },
    { image: null },
    { wallpaper: { ...wallpaper, asset: '../etc/passwd' } },
    { wallpaper: { ...wallpaper, dim: 33 } },
    { wallpaper: { ...wallpaper, average: '#000000' } },
  ])('refuses %j', (patch) => {
    expect(parseThemeSettings({ ...DEFAULT_THEME_SETTINGS, ...patch })).toBeNull();
  });
});

describe('readable suggestion', () => {
  it('offers a change that passes the same checks', () => {
    for (const value of [
      make({ accent: 'custom', customAccent: '#ffee00' }),
      make({
        background: 'custom',
        customBackground: { light: ['#333333', '#444444'], dark: ['#eeeeee', '#ffffff'] },
      }),
    ]) {
      expect(contrastProblems(value)).not.toEqual([]);
      const patch = suggestReadable(value);
      expect(patch).not.toBeNull();
      expect(contrastProblems({ ...value, ...patch })).toEqual([]);
    }
  });
});
