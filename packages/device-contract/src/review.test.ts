import { expect, it } from 'vitest';
import { parsePendingReviews, parsePhoneReview } from './review.js';

it('accepts supported complete reviews and fails closed on future fields or operations', () => {
  const id = 'a'.repeat(32);
  const review = {
    id,
    author: 'Agent',
    expiresAt: 1234,
    version: 'b'.repeat(64),
    before: null,
    change: {
      op: 'create',
      service: { name: 'Media', url: 'https://example.test', category: 'Home' },
    },
  };
  expect(parsePhoneReview(review)).toEqual(review);
  expect(parsePhoneReview({ ...review, extra: true })).toBeNull();
  expect(parsePhoneReview({ ...review, change: { ...review.change, op: 'unknown' } })).toBeNull();
  expect(
    parsePhoneReview({
      ...review,
      change: { ...review.change, service: { ...review.change.service, secret: 'x' } },
    }),
  ).toBeNull();
  expect(
    parsePhoneReview({
      ...review,
      change: { ...review.change, service: { ...review.change.service, checkType: 'future' } },
    }),
  ).toBeNull();
  expect(parsePhoneReview({ ...review, version: 'wrong' })).toBeNull();
});

it('rejects malformed pages and duplicate pending identifiers', () => {
  const item = {
    id: 'c'.repeat(32),
    author: 'Agent',
    expiresAt: 1234,
    supported: true,
    state: 'pending',
  };
  expect(parsePendingReviews({ items: [item], next: null })).toEqual({ items: [item], next: null });
  expect(parsePendingReviews({ items: [item, item], next: null })).toBeNull();
  expect(parsePendingReviews({ items: [item], next: 'invalid' })).toBeNull();
  expect(parsePendingReviews({ items: [{ ...item, unknown: true }], next: null })).toBeNull();
});

it('requires matching current service identifiers and preserves every known field of deletion', () => {
  const id = 'a'.repeat(32);
  const before = {
    id: 4,
    name: 'Media',
    url: 'https://example.test',
    category: 'Home',
    host: null,
    hostExternal: false,
    links: [
      { id: 5, name: 'Help', url: 'https://example.test/help', openTarget: null, type: null },
    ],
  };
  const review = {
    id,
    author: 'Agent',
    expiresAt: 1234,
    version: 'b'.repeat(64),
    before,
    change: { op: 'delete', id: 4 },
  };
  expect(parsePhoneReview(review)).toEqual(review);
  expect(parsePhoneReview({ ...review, change: { op: 'delete', id: 5 } })).toBeNull();
  expect(parsePhoneReview({ ...review, before: { ...before, unexpected: true } })).toBeNull();
  expect(
    parsePhoneReview({
      ...review,
      before: { ...before, links: [{ ...before.links[0], unexpected: true }] },
    }),
  ).toBeNull();
});
