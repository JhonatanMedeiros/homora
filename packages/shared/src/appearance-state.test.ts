import { describe, expect, it } from 'vitest';
import {
  applyOperations,
  parseAppearanceChanges,
  stateProblems,
  activeSettings,
  type AppearanceOperation,
  type AppearanceState,
} from './appearance-state.js';
import { DEFAULT_THEME_SETTINGS } from './appearance-theme.js';

const assets = new Map<string, never>();
const none = (id: string) => assets.get(id);
const state: AppearanceState = {
  own: DEFAULT_THEME_SETTINGS,
  activeThemeId: null,
  themes: [],
  pages: [],
  plan: null,
  library: [],
};
const unreadable = {
  ...DEFAULT_THEME_SETTINGS,
  accent: 'custom' as const,
  customAccent: '#ffee00',
};
const setOwn = (settings: AppearanceState['own']) => ({ type: 'set-own' as const, settings });

const id = (digit: string) => digit.repeat(32);
function create(digit: string, name: string, settings = DEFAULT_THEME_SETTINGS) {
  return { type: 'create-theme' as const, id: id(digit), name, settings };
}
const applied = (from: AppearanceState, ...operations: AppearanceOperation[]) => {
  const next = applyOperations(from, operations);
  if (typeof next === 'string') throw new TypeError(next);
  return next;
};

describe('appearance changes', () => {
  it('reads a revision and canonical operations', () => {
    const request = { revision: 3, operations: [setOwn(unreadable)] };
    expect(parseAppearanceChanges(request)).toEqual(request);
  });

  it.each([
    {},
    { revision: -1, operations: [setOwn(DEFAULT_THEME_SETTINGS)] },
    { revision: 1, operations: [] },
    { revision: 1, operations: [{ type: 'drop-everything' }] },
    { revision: 1, operations: [{ ...setOwn(DEFAULT_THEME_SETTINGS), extra: true }] },
    { revision: 1, operations: Array.from({ length: 51 }, () => setOwn(DEFAULT_THEME_SETTINGS)) },
    { revision: 1, operations: [{ type: 'set-active', themeId: 'official:unknown' }] },
    { revision: 1, operations: [{ type: 'delete-theme', id: 'official:lamplight' }] },
    { revision: 1, operations: [create('a', '   ')] },
    { revision: 1, operations: [{ ...create('a', 'Night'), css: '@import url(x)' }] },
    { revision: 1, operations: [setOwn(DEFAULT_THEME_SETTINGS)], force: true },
  ])('refuses %j', (request) => {
    expect(parseAppearanceChanges(request)).toBeNull();
  });

  it('reports only what a change would leave unreadable', () => {
    const next = applied(state, setOwn(unreadable));
    expect(stateProblems(state, next, none)).toMatchObject([{ themeId: null }]);
    // A value an older release saved is not re-judged while nothing about it changes.
    expect(stateProblems(next, next, none)).toEqual([]);
  });
});

describe('theme catalog', () => {
  const cool = { ...DEFAULT_THEME_SETTINGS, surface: 'cool' as const };

  it('uses the chosen theme and returns to the own look when told to', () => {
    const next = applied(state, create('a', 'Night', cool), {
      type: 'set-active',
      themeId: id('a'),
    });
    expect(activeSettings(next)).toEqual(cool);
    expect(activeSettings(applied(next, { type: 'set-active', themeId: null }))).toEqual(state.own);
  });

  it('keeps names unique ignoring case and never touches official themes', () => {
    const one = applied(state, create('a', 'Night'));
    expect(applyOperations(one, [create('b', 'night')])).toBe('theme-name');
    expect(applyOperations(one, [create('a', 'Other')])).toBe('theme-missing');
    expect(applyOperations(one, [{ type: 'delete-theme', id: id('b'), replacement: null }])).toBe(
      'theme-missing',
    );
  });

  it('moves the choice to the replacement when the theme in use is deleted', () => {
    const one = applied(state, create('a', 'Night'), { type: 'set-active', themeId: id('a') });
    const remove = (replacement: string | null) =>
      applyOperations(one, [{ type: 'delete-theme', id: id('a'), replacement }]);
    expect(remove('official:harbor')).toMatchObject({ activeThemeId: 'official:harbor' });
    expect(remove(null)).toMatchObject({ activeThemeId: null, themes: [] });
    expect(remove(id('c'))).toBe('theme-missing');
  });

  it('refuses the whole save when one theme would be unreadable', () => {
    const next = applied(state, create('a', 'Yellow', unreadable));
    expect(stateProblems(state, next, none)).toMatchObject([{ themeId: id('a') }]);
  });
});
