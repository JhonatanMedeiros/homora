import { expect, it } from 'vitest';
import { z } from 'zod';
import {
  booleanConfigShape,
  createConnectionSchema,
  publicBooleanKeys,
  publicFieldKeys,
  updateConnectionSchema,
} from './integration-schemas.js';

it('keeps a connection document from before boolean fields valid', () => {
  const old = { type: 'jellyfin', name: 'Media', url: 'https://media.example' };
  expect(createConnectionSchema.parse(old)).toMatchObject(old);
  expect(updateConnectionSchema.parse({ name: 'Media' })).toEqual({ name: 'Media' });
  expect(createConnectionSchema.safeParse({ ...old, notAField: true }).success).toBe(false);
  expect(publicBooleanKeys.filter((key) => publicFieldKeys.includes(key))).toEqual([]);
});

it('stores a declared boolean as true or false and rejects text', () => {
  const stored = z
    .object({
      url: z.string(),
      allowPrivate: z.boolean().default(false),
      ...booleanConfigShape(['readExtra']),
    })
    .strict();
  expect(stored.parse({ url: 'https://old.example' })).toEqual({
    url: 'https://old.example',
    allowPrivate: false,
  });
  const on = stored.parse({ url: 'https://old.example', readExtra: true }) as Record<
    string,
    unknown
  >;
  const off = stored.parse({ url: 'https://old.example', readExtra: false }) as Record<
    string,
    unknown
  >;
  expect(on.readExtra).toBe(true);
  expect(off.readExtra).toBe(false);
  expect(stored.safeParse({ url: 'https://old.example', readExtra: 'yes' }).success).toBe(false);
  expect(stored.safeParse({ url: 'https://old.example', other: true }).success).toBe(false);
});
