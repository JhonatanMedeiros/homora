import { describe, expect, it } from 'vitest';
import {
  isConnectivityReference,
  referenceKind,
  referenceResultFresh,
  shouldHoldFailure,
} from './connectivity.js';

const reference = { connectivityReference: true, url: null, agentSourceId: null };
const down = (kind: 'public' | 'private') => ({ kind, failing: true });
const up = (kind: 'public' | 'private') => ({ kind, failing: false });

describe('connectivity references', () => {
  it('accepts only a probe Homora checks itself', () => {
    expect(isConnectivityReference(reference)).toBe(true);
    expect(isConnectivityReference({ ...reference, connectivityReference: false })).toBe(false);
    expect(isConnectivityReference({ ...reference, url: 'https://card.example' })).toBe(false);
    expect(isConnectivityReference({ ...reference, agentSourceId: 'branch' })).toBe(false);
    expect(isConnectivityReference({ url: null })).toBe(false);
  });

  it('splits references by the address, without resolving it', () => {
    expect(referenceKind('http://192.168.1.1')).toBe('private');
    expect(referenceKind('http://gateway.lan')).toBe('private');
    expect(referenceKind('http://wan.example')).toBe('public');
    expect(referenceKind('http://one.one.one.one')).toBe('public');
  });

  it('holds by kind, and never lets a healthy reference of that kind be ignored', () => {
    expect(shouldHoldFailure(true, [down('public')])).toBe(true);
    expect(shouldHoldFailure(true, [down('public'), up('public')])).toBe(false);
    expect(shouldHoldFailure(true, [down('public'), up('private')])).toBe(true);
    expect(shouldHoldFailure(true, [up('public'), down('private')])).toBe(true);
    expect(shouldHoldFailure(false, [down('public')])).toBe(false);
    expect(shouldHoldFailure(false, [down('private')])).toBe(true);
    expect(shouldHoldFailure(false, [down('private'), up('private')])).toBe(false);
    expect(shouldHoldFailure(true, [up('public')])).toBe(false);
    expect(shouldHoldFailure(true, [])).toBe(false);
  });

  it('treats a result as fresh only inside the interval and not before the failing check', () => {
    const at = new Date(1_000_000).toISOString();
    expect(referenceResultFresh(at, 60, 1_000_000, 1_000_000)).toBe(true);
    expect(referenceResultFresh(at, 60, 1_000_000, 1_000_000 + 60_000)).toBe(true);
    expect(referenceResultFresh(at, 60, 1_000_000, 1_000_000 + 60_001)).toBe(false);
    expect(referenceResultFresh(at, 60, 1_010_000, 1_010_000)).toBe(false);
    expect(referenceResultFresh(null, 60, 0, 0)).toBe(false);
    expect(referenceResultFresh('not-a-date', 60, 0, 0)).toBe(false);
  });
});
