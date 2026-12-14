import { describe, expect, it } from 'vitest';
import { parseThemeFile } from './appearance-file.js';
import { DEFAULT_THEME_SETTINGS } from './appearance-theme.js';

const hash = 'a'.repeat(64);
const file = {
  format: 'homora-theme',
  version: 1,
  name: 'Night',
  settings: DEFAULT_THEME_SETTINGS,
};
const withPicture = {
  ...file,
  settings: {
    ...DEFAULT_THEME_SETTINGS,
    wallpaper: { sha256: hash, position: 'fill', dim: 60 },
  },
  wallpapers: [{ sha256: hash, data: 'UklGRg==' }],
};

describe('theme file', () => {
  it('reads appearance only, with or without a picture and a stylesheet', () => {
    expect(parseThemeFile(file)).toMatchObject({ name: 'Night', image: null, css: null });
    expect(parseThemeFile(withPicture)).toMatchObject({ image: 'UklGRg==' });
    expect(parseThemeFile({ ...withPicture, wallpapers: undefined })).toMatchObject({
      wallpaper: { sha256: hash },
      image: null,
    });
    expect(parseThemeFile({ ...file, css: 'a { color: red }' })).toMatchObject({
      css: 'a { color: red }',
      cssProblem: null,
    });
  });

  it('leaves out a stylesheet that reaches outside and says why', () => {
    expect(parseThemeFile({ ...file, css: 'a{background:url(https://x.test/a)}' })).toMatchObject({
      css: null,
      cssProblem: 'external-url',
    });
  });

  it.each([
    null,
    [],
    { ...file, format: 'homora-export' },
    { ...file, services: [] },
    { ...file, name: '' },
    { ...file, css: 4 },
    { ...file, settings: { ...DEFAULT_THEME_SETTINGS, accent: 'gold' } },
    { ...file, settings: { ...DEFAULT_THEME_SETTINGS, weather: 'x' } },
    { ...file, settings: { ...DEFAULT_THEME_SETTINGS, wallpaper: { asset: 'x' } } },
    { ...withPicture, wallpapers: [{ sha256: hash, data: 'https://example.test/a.png' }] },
    { ...withPicture, wallpapers: [{ sha256: 'b'.repeat(64), data: 'UklGRg==' }] },
    { ...withPicture, wallpapers: [{ sha256: hash, data: 'UklGRg==', path: '../x' }] },
    { ...file, wallpapers: [{ sha256: hash, data: 'UklGRg==' }] },
  ])('refuses %#', (input) => {
    expect(parseThemeFile(input)).toBe('theme-file-invalid');
  });

  it('tells a newer format apart from a broken one', () => {
    expect(parseThemeFile({ ...file, version: 2 })).toBe('theme-file-version');
  });
});
