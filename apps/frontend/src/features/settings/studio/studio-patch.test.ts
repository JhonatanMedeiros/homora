import { expect, it } from 'vitest';
import { DEFAULT_THEME_SETTINGS } from '@homora/shared';
import { patchSettings } from './studio-patch';

it('leaves a default out, so choosing it again is not a change', () => {
  const cool = patchSettings(DEFAULT_THEME_SETTINGS, { surface: 'cool' });
  expect(cool.surface).toBe('cool');
  expect(patchSettings(cool, { surface: 'default' })).toEqual(DEFAULT_THEME_SETTINGS);
});

it('supplies and drops the colours that custom choices need', () => {
  const custom = patchSettings(DEFAULT_THEME_SETTINGS, { accent: 'custom', background: 'custom' });
  expect(custom.customAccent).toMatch(/^#[0-9a-f]{6}$/);
  expect(custom.customBackground?.light).toHaveLength(2);
  const back = patchSettings(custom, { accent: 'ember', background: 'flat' });
  expect(back).toEqual(DEFAULT_THEME_SETTINGS);
});

it('keeps the current settings when a value is not allowed', () => {
  expect(patchSettings(DEFAULT_THEME_SETTINGS, { cardOpacity: 12 })).toBe(DEFAULT_THEME_SETTINGS);
});
