import { expect, it } from 'vitest';
import { contrastProblems } from './appearance.js';
import { OFFICIAL_THEMES, parseThemeName } from './appearance-catalog.js';
import { appearanceOf, parseThemeSettings } from './appearance-theme.js';

it('ships only themes that are valid and readable', () => {
  for (const theme of OFFICIAL_THEMES) {
    expect(parseThemeSettings(theme.settings), theme.id).not.toBeNull();
    expect(
      contrastProblems(appearanceOf(theme.settings, (id) => new Map<string, never>().get(id))),
      theme.id,
    ).toEqual([]);
  }
});

it('accepts a short plain name and nothing else', () => {
  expect(parseThemeName('  Night shift  ')).toBe('Night shift');
  for (const name of ['', '   ', 'a'.repeat(41), 'line\nbreak', 4])
    expect(parseThemeName(name)).toBeNull();
});
