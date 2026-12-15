import { describe, expect, it } from 'vitest';
import { systemicFailureWithoutReference } from './connectivity-hint';

const down = (reason = 'no-response') => ({ status: 'unavailable', reason });
const up = { status: 'available', reason: 'responding' };

describe('systemic failure without a connectivity reference', () => {
  it('is quiet until one reason is a majority of at least three measured checks', () => {
    expect(systemicFailureWithoutReference({ 1: down(), 2: down() }, [])).toBe(false);
    expect(systemicFailureWithoutReference({ 1: down(), 2: down(), 3: up }, [])).toBe(true);
    expect(systemicFailureWithoutReference({ 1: down(), 2: down(), 3: down() }, [])).toBe(true);
    expect(
      systemicFailureWithoutReference(
        { 1: down(), 2: down('cert-invalid'), 3: down('cert-invalid'), 4: up },
        [],
      ),
    ).toBe(false);
  });

  it('ignores unknown checks and stays quiet once any probe is a reference', () => {
    const statuses = { 1: down(), 2: down(), 3: down(), 4: { status: 'unknown' } };
    expect(systemicFailureWithoutReference(statuses, [])).toBe(true);
    expect(systemicFailureWithoutReference(statuses, [{ connectivityReference: false }])).toBe(
      true,
    );
    expect(systemicFailureWithoutReference(statuses, [{ connectivityReference: true }])).toBe(
      false,
    );
    expect(systemicFailureWithoutReference(statuses, null)).toBe(false);
  });
});
