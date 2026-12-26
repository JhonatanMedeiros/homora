import { expect, it } from 'vitest';
import { connectionFlagOn } from '../integration-manifest.js';
import { booleanField } from './fields.js';

it('treats a boolean connection field as off unless the value is exactly true', () => {
  expect(connectionFlagOn(true)).toBe(true);
  for (const value of [false, undefined, null, 'true', 1, 'yes'])
    expect(connectionFlagOn(value)).toBe(false);
});

it('builds an optional boolean field with help and a warning, and no default', () => {
  expect(
    booleanField({
      key: 'readExtra',
      label: 'Read extra',
      help: 'Reads one more list.',
      warning: 'The permission can also change settings. Homora only reads.',
      warningKey: 'integration.example.readExtra.warning',
    }),
  ).toEqual({
    key: 'readExtra',
    kind: 'boolean',
    label: 'Read extra',
    help: 'Reads one more list.',
    warning: 'The permission can also change settings. Homora only reads.',
    warningKey: 'integration.example.readExtra.warning',
    required: false,
  });
});
