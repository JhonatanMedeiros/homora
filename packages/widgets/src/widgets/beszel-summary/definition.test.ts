import { expect, it } from 'vitest';
import { defaultConfig, widgetBeszelSummaryWidget } from './definition.js';

it('accepts a compact list limit and rejects a row per host', () => {
  expect(widgetBeszelSummaryWidget.parseConfig(defaultConfig)).toEqual({ limit: 5 });
  expect(widgetBeszelSummaryWidget.parseConfig({ limit: 8 })).toEqual({ limit: 8 });
  for (const value of [
    null,
    {},
    { limit: 0 },
    { limit: 9 },
    { limit: 1.5 },
    { limit: 5, host: 'system-a' },
  ])
    expect(widgetBeszelSummaryWidget.parseConfig(value)).toBeNull();
});
