import { expect, it } from 'vitest';
import { AUTO_APPROVAL_CATEGORIES } from '@homora/shared';
import { AUTONOMY_STOPS, canPropose, stopOf } from './autonomy';

it('names a stored policy by its stop, and anything else as custom', () => {
  expect(stopOf([])).toBe('ask');
  expect(stopOf(['layout', 'organization'])).toBe('low');
  expect(stopOf([...AUTO_APPROVAL_CATEGORIES])).toBe('scoped');
  expect(stopOf(['acknowledgement'])).toBeNull();
  expect(stopOf(['organization'])).toBeNull();
});

it('only ever offers categories the server knows', () => {
  for (const stop of AUTONOMY_STOPS)
    for (const category of stop.categories) expect(AUTO_APPROVAL_CATEGORIES).toContain(category);
});

it('knows which scopes can produce each category', () => {
  expect(canPropose('layout', ['organization:propose'])).toBe(false);
  expect(canPropose('organization', ['groups:propose'])).toBe(true);
  expect(canPropose('acknowledgement', ['incidents:propose'])).toBe(true);
});
