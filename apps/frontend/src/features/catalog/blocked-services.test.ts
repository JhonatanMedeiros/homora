import { describe, expect, it } from 'vitest';
import { monitoringState } from '@homora/widgets';
import { estimateBlockedIds } from './blocked-services';

const PUBLIC = 'https://home.example.test/';
const PRIVATE = 'http://192.168.0.12/';
const OWN = null;
const ALT_PUBLIC = 'https://status.example.test/health';
const ALT_PRIVATE = 'http://10.0.0.5/health';

const readings = {
  available: { status: 'available' },
  failure: { status: 'unavailable', reason: 'error-status' },
  blocked: { status: 'unknown', reason: 'destination-blocked' },
  unchecked: { status: 'unknown', reason: 'unchecked' },
} as const;

/** What the card, the filter and the summary all derive from the same inputs. */
function stateOf(
  url: string,
  checkUrl: string | null,
  reading: (typeof readings)[keyof typeof readings] | undefined,
) {
  const service = { id: 1, url, checkUrl };
  const blocked = estimateBlockedIds([service], reading ? { 1: reading } : {}).has(1);
  return monitoringState({ ...reading, blocked });
}

describe('blocked estimate', () => {
  it.each([
    // [open url, own/alternate target, reading, expected]
    [PUBLIC, OWN, 'available', 'ok'],
    [PUBLIC, OWN, 'failure', 'down'],
    [PUBLIC, OWN, 'blocked', 'blocked'],
    [PRIVATE, OWN, 'available', 'ok'],
    [PRIVATE, OWN, 'failure', 'down'],
    [PRIVATE, OWN, 'blocked', 'blocked'],
    [PUBLIC, ALT_PUBLIC, 'available', 'ok'],
    [PUBLIC, ALT_PUBLIC, 'failure', 'down'],
    [PUBLIC, ALT_PUBLIC, 'blocked', 'blocked'],
    // The card opens a private address, the probe goes to a public one: the 503 stays visible.
    [PRIVATE, ALT_PUBLIC, 'available', 'ok'],
    [PRIVATE, ALT_PUBLIC, 'failure', 'down'],
    [PRIVATE, ALT_PUBLIC, 'blocked', 'blocked'],
    [PUBLIC, ALT_PRIVATE, 'failure', 'down'],
    [PUBLIC, ALT_PRIVATE, 'blocked', 'blocked'],
    // Before the first reading, the effective target decides the estimate.
    [PRIVATE, OWN, undefined, 'blocked'],
    [PRIVATE, ALT_PUBLIC, undefined, 'unknown'],
    [PUBLIC, ALT_PRIVATE, undefined, 'blocked'],
    [PRIVATE, OWN, 'unchecked', 'blocked'],
  ] as const)('%s with %s and reading %s is %s', (url, checkUrl, reading, expected) => {
    expect(stateOf(url, checkUrl, reading === undefined ? undefined : readings[reading])).toBe(
      expected,
    );
  });

  it('never estimates a block for an authorized private card', () => {
    expect(estimateBlockedIds([{ id: 1, url: PRIVATE, allowPrivate: true }], {}).size).toBe(0);
  });
});
