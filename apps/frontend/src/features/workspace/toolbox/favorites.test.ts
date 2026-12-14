// @vitest-environment happy-dom
import { afterEach, expect, it } from 'vitest';
import { favoriteScope, readFavorites, writeFavorites } from './favorites';

afterEach(() => localStorage.clear());

const valid = ['cidr', 'json'];

it('keeps favorite lists apart for two accounts and drops retired ids', () => {
  const ada = favoriteScope('Ada@Example.com');
  const bob = favoriteScope('bob@example.com');
  expect(ada).not.toBe(bob);
  expect(favoriteScope(' ada@example.com ')).toBe(ada);
  expect(writeFavorites(ada, ['cidr', 'retired', 'cidr'])).toBe(true);
  expect(writeFavorites(bob, ['json'])).toBe(true);
  expect(readFavorites(ada, valid).ids).toEqual(['cidr']);
  expect(readFavorites(bob, valid).ids).toEqual(['json']);
  expect(localStorage.getItem(`homora.toolbox.favorites.${ada}`)).toBe(JSON.stringify(['cidr']));
});

it('treats corrupt or unavailable storage as an empty in-memory list', () => {
  const scope = favoriteScope('ada@example.com');
  localStorage.setItem(`homora.toolbox.favorites.${scope}`, '{');
  expect(readFavorites(scope, valid)).toEqual({ ids: [], persistent: true });
  expect(localStorage.getItem(`homora.toolbox.favorites.${scope}`)).toBe('[]');

  const storage = localStorage;
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    get() {
      throw new Error('blocked');
    },
  });
  expect(readFavorites(scope, valid)).toEqual({ ids: [], persistent: false });
  expect(writeFavorites(scope, ['cidr'])).toBe(false);
  Object.defineProperty(window, 'localStorage', { configurable: true, value: storage });
});
