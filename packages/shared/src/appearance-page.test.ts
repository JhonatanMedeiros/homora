import { describe, expect, it } from 'vitest';
import { DEFAULT_THEME_SETTINGS, type ThemeSettings } from './appearance-theme.js';
import { applyOverrides, parsePageOverrides } from './appearance-page.js';
import {
  applyOperations,
  pageLooks,
  pageSettings,
  parseOperation,
  stateProblems,
  type AppearanceOperation,
  type AppearanceState,
} from './appearance-state.js';

const DESK = '1'.repeat(32);
const COOL: ThemeSettings = { ...DEFAULT_THEME_SETTINGS, surface: 'cool', radius: 'round' };
const none = (id: string) => new Map<string, never>().get(id);
const start: AppearanceState = {
  own: DEFAULT_THEME_SETTINGS,
  activeThemeId: null,
  themes: [{ id: DESK, name: 'Desk', settings: COOL }],
  pages: [],
  plan: null,
  library: [],
};
const apply = (state: AppearanceState, ...operations: AppearanceOperation[]) => {
  const next = applyOperations(state, operations);
  if (typeof next === 'string') throw new TypeError(next);
  return next;
};
const page = (pageId: number, themeId: string | null, overrides = {}): AppearanceOperation => ({
  type: 'set-page',
  pageId,
  themeId,
  overrides,
});

describe('page overrides', () => {
  it('keeps only canonical values and allows the default as a value', () => {
    expect(
      parsePageOverrides({
        accent: { accent: 'sky', customAccent: null },
        surface: 'default',
        wallpaper: null,
      }),
    ).toEqual({
      accent: { accent: 'sky', customAccent: null },
      surface: 'default',
      wallpaper: null,
    });
    for (const input of [
      { layout: 'grid' },
      { surface: 'neon' },
      { accent: { accent: 'custom', customAccent: null } },
      { accent: { accent: 'sky', customAccent: null, extra: 1 } },
      { background: { background: 'custom' } },
      'x',
    ])
      expect(parsePageOverrides(input), JSON.stringify(input)).toBeNull();
  });

  it('replaces only the fields it names', () => {
    expect(applyOverrides(COOL, { surface: 'default', blur: true })).toEqual({
      ...DEFAULT_THEME_SETTINGS,
      radius: 'round',
      blur: true,
    });
  });

  it('refuses a page id that is not one', () => {
    for (const pageId of [0, -1, 1.5, '1'])
      expect(parseOperation({ type: 'set-page', pageId, themeId: null, overrides: {} })).toBeNull();
  });
});

describe('pages in the appearance state', () => {
  const state = apply(
    start,
    page(1, DESK, { accent: { accent: 'sky', customAccent: null } }),
    page(2, DESK, { radius: 'none' }),
  );

  it('gives pages on one theme their own differences, following the theme otherwise', () => {
    const edited = apply(state, {
      type: 'update-theme',
      id: DESK,
      name: 'Desk',
      settings: { ...COOL, surface: 'warm' },
    });
    expect(pageSettings(edited, edited.pages[0]!)).toMatchObject({
      accent: 'sky',
      radius: 'round',
      surface: 'warm',
    });
    expect(pageSettings(edited, edited.pages[1]!)).toMatchObject({
      accent: 'ember',
      radius: 'none',
      surface: 'warm',
    });
    expect(Object.keys(pageLooks(edited, none))).toEqual(['1', '2']);
  });

  it('drops a page that returns to the installation', () => {
    const reset = apply(state, page(1, null));
    expect(reset.pages.map((item) => item.pageId)).toEqual([2]);
    // Choosing nothing but the default look is not a look of its own.
    expect(pageLooks(apply(start, page(3, 'official:lamplight')), none)).toEqual({});
  });

  it('moves pages to the replacement of a deleted theme, or back to inheritance', () => {
    const replaced = apply(state, {
      type: 'delete-theme',
      id: DESK,
      replacement: 'official:harbor',
    });
    expect(replaced.pages.map((item) => item.themeId)).toEqual([
      'official:harbor',
      'official:harbor',
    ]);
    const inherited = apply(state, { type: 'delete-theme', id: DESK, replacement: null });
    expect(inherited.pages.map((item) => [item.themeId, Object.keys(item.overrides)])).toEqual([
      [null, ['accent']],
      [null, ['radius']],
    ]);
  });

  it('judges the look a page ends up with, also when only its base changed', () => {
    const faded = apply(start, page(1, null, { cardOpacity: 70 }));
    expect(stateProblems(start, faded, none)).toEqual([]);
    const yellow = {
      ...DEFAULT_THEME_SETTINGS,
      accent: 'custom' as const,
      customAccent: '#ffee00',
    };
    const unreadable = apply(
      start,
      page(1, null, {
        accent: { accent: yellow.accent, customAccent: yellow.customAccent },
      }),
    );
    expect(stateProblems(start, unreadable, none)).toMatchObject([{ pageId: 1 }]);
    // Left out instead of painted, should it ever be stored.
    expect(pageLooks(unreadable, none)).toEqual({});
  });
});
