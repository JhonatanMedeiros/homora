import { describe, expect, it } from 'vitest';
import { failureClass } from './knowledge.js';

describe('failureClass', () => {
  it('does not treat a held connectivity reading as a failure class', () => {
    expect(failureClass('connectivity-lost', null)).toBeNull();
    expect(failureClass('no-response', null)).toBe('no-response');
  });
});
