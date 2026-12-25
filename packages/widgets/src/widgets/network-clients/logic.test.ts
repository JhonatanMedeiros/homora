import { describe, expect, it } from 'vitest';
import { readClientCounts } from './logic.js';

describe('client counts', () => {
  it('keeps a measured zero', () => {
    expect(readClientCounts({ clients: { total: 0, wired: 0, wireless: 0 } })).toEqual({
      status: 'counted',
      total: 0,
      wired: 0,
      wireless: 0,
    });
  });

  it.each([
    ['collection-disabled', 'disabled'],
    ['collection-unknown', 'unconfirmed'],
    ['not-reported', 'unreported'],
    ['failed', 'failed'],
  ])('reports %s as %s and never as zero', (reason, status) => {
    expect(readClientCounts({ clients: null, unavailable: { clients: reason } })).toEqual({
      status,
    });
  });

  it('refuses a shape that is not a summary', () => {
    for (const data of [null, [], { clients: { total: -1, wired: 0, wireless: 0 } }, {}])
      expect(readClientCounts(data)).toBeNull();
  });
});
