import { expect, it } from 'vitest';
import { isPortableWidget } from '../../index.js';
import { defaultDockerContainersConfig, widgetDockerContainersWidget } from './definition.js';

it('accepts only a portable source name and a bounded limit', () => {
  const parse = widgetDockerContainersWidget.parseConfig;
  expect(parse(defaultDockerContainersConfig)).toEqual({ source: '', limit: 20 });
  expect(parse({ source: 'NAS', limit: 50 })).toEqual({ source: 'NAS', limit: 50 });
  expect(isPortableWidget(widgetDockerContainersWidget)).toBe(true);
  for (const value of [
    null,
    [],
    {},
    { source: ' NAS', limit: 5 },
    { source: 'a'.repeat(81), limit: 5 },
    { source: 1, limit: 5 },
    { source: '', limit: 0 },
    { source: '', limit: 51 },
    { source: '', limit: 1.5 },
    { source: '', limit: 5, extra: true },
  ])
    expect(parse(value)).toBeNull();
});
