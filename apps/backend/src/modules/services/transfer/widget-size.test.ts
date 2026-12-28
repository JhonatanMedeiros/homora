import { expect, it, vi } from 'vitest';
import { defineWidget } from '@homora/widgets';
import { parseTransfer, planImport, serializeConfiguration } from './index.js';

// oxlint-disable-next-line typescript/no-floating-promises -- Bun awaits the hoisted mock factory.
vi.mock('@homora/integrations', async (importOriginal) => {
  const { defineWidget: defineSyntheticWidget } = await import('@homora/widgets');
  const synthetic = defineSyntheticWidget({
    type: 'synthetic',
    version: 1,
    locations: ['page'],
    source: null,
    fields: [],
    portable: true,
    sizes: ['normal', 'wide'],
    parseConfig: (value: unknown) => value,
  });
  const internal = {
    ...synthetic,
    type: 'internal',
    source: { contract: 'homora:monitoring-summary', version: 1 },
    fields: [],
    portable: false,
  };
  return {
    ...(await importOriginal<typeof import('@homora/integrations')>()),
    resolveWidget: (type: string) =>
      type === 'synthetic' ? synthetic : type === 'internal' ? internal : undefined,
  };
});

it('round-trips wide and defaults old files to normal', () => {
  const widget = {
    page: 'Home',
    type: 'synthetic',
    name: 'Sample',
    config: {},
    size: 'wide' as const,
  };
  for (const format of ['json', 'yaml'] as const) {
    const text = serializeConfiguration([], [], format, { pages: ['Home'], widgets: [widget] });
    expect(parseTransfer(text).document.widgets).toEqual([widget]);
    const old = serializeConfiguration([], [], format, {
      pages: ['Home'],
      widgets: [{ ...widget, size: undefined }],
    });
    expect(parseTransfer(old).document.widgets?.[0]?.size).toBe('normal');
  }
});

it('defaults definitions and rejects invalid sizes', () => {
  const base = {
    type: 'sample',
    version: 1,
    locations: ['page'] as const,
    source: null,
    fields: [],
    parseConfig: (value: unknown) => value,
  };
  expect(defineWidget(base).sizes).toEqual(['normal']);
  expect(() => defineWidget({ ...base, sizes: ['wide'] })).toThrow('Invalid widget sizes');
});

it('imports internal sources as local, with no connection descriptor', () => {
  const widget = {
    page: 'Home',
    type: 'internal',
    name: 'Monitor',
    config: {},
    size: 'normal' as const,
  };
  const text = serializeConfiguration([], [], 'json', { pages: ['Home'], widgets: [widget] });
  expect(text).not.toContain('connectionId');
  const parsed = parseTransfer(text);
  expect(parsed.issues).toEqual([]);
  expect(parsed.document.widgets).toEqual([widget]);
  expect(planImport(parsed, { groups: [], services: [], pages: ['Home'] }).widgets[0].status).toBe(
    'new',
  );
});
