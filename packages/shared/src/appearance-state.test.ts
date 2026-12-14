import { describe, expect, it } from 'vitest';
import {
  applyOperations,
  parseAppearanceChanges,
  stateProblems,
  type AppearanceState,
} from './appearance-state.js';
import { DEFAULT_THEME_SETTINGS } from './appearance-theme.js';

const assets = new Map<string, never>();
const none = (id: string) => assets.get(id);
const state: AppearanceState = { own: DEFAULT_THEME_SETTINGS };
const unreadable = {
  ...DEFAULT_THEME_SETTINGS,
  accent: 'custom' as const,
  customAccent: '#ffee00',
};
const setOwn = (settings: AppearanceState['own']) => ({ type: 'set-own' as const, settings });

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
    { revision: 1, operations: [setOwn(DEFAULT_THEME_SETTINGS)], force: true },
  ])('refuses %j', (request) => {
    expect(parseAppearanceChanges(request)).toBeNull();
  });

  it('reports only what a change would leave unreadable', () => {
    const next = applyOperations(state, [setOwn(unreadable)]);
    expect(stateProblems(state, next, none)).toMatchObject([{ target: 'default' }]);
    // A value an older release saved is not re-judged while nothing about it changes.
    expect(stateProblems(next, next, none)).toEqual([]);
  });
});
