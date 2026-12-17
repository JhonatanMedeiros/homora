import { describe, expect, it } from 'vitest';
import { coverageOf, summarizeStatus } from './status-summary';

const now = Date.UTC(2026, 11, 17);
const service = (id: number) => ({ id, name: `S${id}` });
const ok = { status: 'available', lastAttempt: 'x', latencyMs: 10 };
const blockedReading = { status: 'unknown', reason: 'destination-blocked', lastAttempt: 'x' };
const maintenance = { status: 'unknown', reason: 'maintenance', lastAttempt: 'x' };

function coverage(entries: Record<number, object>, blockedIds: number[] = [], statusError = false) {
  const summary = summarizeStatus({
    services: Object.keys(entries).map((id) => service(Number(id))),
    statuses: entries as never,
    blockedIds: new Set(blockedIds),
    now,
  });
  return coverageOf(summary, statusError);
}

describe('coverage shared by the header and the Summary', () => {
  it('is full only when every service was measured', () => {
    expect(coverage({ 1: ok, 2: ok })).toEqual({ kind: 'full' });
  });
  it('is partial with some services blocked, and names how many', () => {
    expect(coverage({ 1: ok, 2: blockedReading }, [2])).toEqual({ kind: 'partial', unmeasured: 1 });
  });
  it('is partial, not certain, when every target is blocked', () => {
    expect(coverage({ 1: blockedReading, 2: blockedReading }, [1, 2])).toEqual({
      kind: 'partial',
      unmeasured: 2,
    });
  });
  it('counts services nobody measured yet the same way', () => {
    expect(coverage({ 1: ok, 2: { status: 'unknown', lastAttempt: 'x' } })).toEqual({
      kind: 'partial',
      unmeasured: 1,
    });
  });
  it('says nothing certain for an empty list or one only in maintenance', () => {
    expect(coverage({})).toEqual({ kind: 'empty' });
    expect(coverage({ 1: maintenance })).toEqual({ kind: 'empty' });
  });
  it('keeps maintenance apart from what is unmeasured', () => {
    expect(coverage({ 1: ok, 2: maintenance })).toEqual({ kind: 'full' });
  });
  it('is unreliable when the refresh failed, whatever the readings say', () => {
    expect(coverage({ 1: ok }, [], true)).toEqual({ kind: 'unreliable' });
  });
});
