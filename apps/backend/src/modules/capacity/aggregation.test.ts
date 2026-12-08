import { expect, it } from 'vitest';
import { aggregateCapacity } from './aggregation.js';

it('preserves gaps and weights usage by capacity instead of averaging percentages', () => {
  expect(
    aggregateCapacity(
      [
        { at: 0, used: 9, total: 10 },
        { at: 120, used: 10, total: 100 },
      ],
      0,
      240,
      60,
    ),
  ).toEqual({
    start: 0,
    end: 240,
    count: 2,
    expected: 4,
    min: 0.1,
    max: 0.9,
    usedSum: 19,
    totalSum: 110,
    minTotal: 10,
    maxTotal: 100,
  });
  expect(aggregateCapacity([], 0, 240, 60)).toBeNull();
});
it('rejects invalid and duplicate slots instead of fabricating coverage', () => {
  expect(() =>
    aggregateCapacity(
      [
        { at: 1, used: 0, total: 10 },
        { at: 2, used: 1, total: 10 },
      ],
      0,
      240,
      60,
    ),
  ).toThrow('Duplicate capacity slot');
  expect(() => aggregateCapacity([{ at: 240, used: 0, total: 10 }], 0, 240, 60)).toThrow(
    'Invalid capacity point',
  );
  expect(() => aggregateCapacity([{ at: 0, used: 0, total: 0 }], 0, 240, 60)).toThrow(
    'Invalid capacity point',
  );
});
