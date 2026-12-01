import { describe, expect, it } from 'vitest';
import { listOf, mapOf, objectOf, readJson } from './response';

type Row = { id: number; name: string };
const row = objectOf<Row>({ id: 'number', name: 'string' });
const answer = (body: unknown) => ({ json: async () => body });

describe('response shapes', () => {
  it('returns the answer with the fields it does not name', async () => {
    const body = [{ id: 1, name: 'a', extra: true }];
    await expect(readJson(answer(body), listOf(row))).resolves.toEqual(body);
  });

  it.each([null, {}, 'text', [{ id: '1', name: 'a' }], [{ id: 1 }], [null]])(
    'refuses %j as a list of rows',
    async (body) => {
      await expect(readJson(answer(body), listOf(row))).rejects.toThrow('Unexpected response');
    },
  );

  it('checks every value of a map', () => {
    expect(mapOf(row)({ 7: { id: 7, name: 'a' } })).toHaveProperty('7');
    expect(() => mapOf(row)({ 7: null })).toThrow();
    expect(() => mapOf(row)([])).toThrow();
  });
});
