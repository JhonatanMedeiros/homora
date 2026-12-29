import { describe, expect, it } from 'vitest';
import { assertFields, parseWithHiddenFields, readHiddenFields, shownFields } from './fields.js';
import { getWidget } from './registry.js';

const fields = [
  { id: 'one', label: 'One' },
  { id: 'two', label: 'Two' },
];

describe('hidden widget information', () => {
  it('rejects ids that could not be stored or told apart', () => {
    expect(() => assertFields('example', fields)).not.toThrow();
    expect(() => assertFields('example', [fields[0]!, fields[0]!])).toThrow('example');
    expect(() => assertFields('example', [{ id: 'Not an id', label: 'x' }])).toThrow('example');
  });

  it('keeps declared ids in declaration order and drops the ones it does not know', () => {
    expect(readHiddenFields(fields, ['two', 'later-version', 'one'])).toEqual(['one', 'two']);
    expect(readHiddenFields(fields, undefined)).toEqual([]);
    for (const value of ['one', [1], ['Not an id'], Array.from({ length: 65 }, () => 'one')])
      expect(readHiddenFields(fields, value)).toBeNull();
  });

  it('shows everything a configuration does not hide', () => {
    const shows = shownFields({ hiddenFields: ['one'] });
    expect([shows('one'), shows('two'), shows('new')]).toEqual([false, true, true]);
    for (const config of [undefined, {}, { hiddenFields: 'one' }])
      expect(shownFields(config)('one')).toBe(true);
  });

  it('wraps a parser without the parser seeing what was hidden', () => {
    const seen: unknown[] = [];
    const parse = parseWithHiddenFields(fields, (value) => {
      seen.push(value);
      return { city: 'x' };
    });
    expect(parse({ city: 'x', hiddenFields: ['one'] })).toEqual({
      city: 'x',
      hiddenFields: ['one'],
    });
    expect(parse({ city: 'x', hiddenFields: [] })).toEqual({ city: 'x' });
    expect(parse({ city: 'x', hiddenFields: 'one' })).toBeNull();
    expect(seen).toEqual([{ city: 'x' }, { city: 'x' }, { city: 'x' }]);
  });

  it('keeps what was hidden when a widget rewrites its configuration for export', () => {
    const history = getWidget('latency-history')!;
    const config = history.parseConfig({
      ...(history.defaultConfig as object),
      hiddenFields: ['chart'],
    });
    expect(history.portableConfig!(config!)).toMatchObject({
      target: null,
      hiddenFields: ['chart'],
    });
  });
});
