import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseReviewPairing } from './review-pairing';

test('only accepts a review code for the selected HTTPS server', () => {
  const token = `hmr_${'a'.repeat(43)}`;
  const selected = 'https://homora.example.test';
  assert.equal(parseReviewPairing(JSON.stringify({ homoraReview: 1, url: selected, token }), selected), token);
  assert.equal(parseReviewPairing(JSON.stringify({ homoraReview: 1, url: 'https://other.example.test', token }), selected), null);
  assert.equal(parseReviewPairing(JSON.stringify({ homoraReview: 2, url: selected, token }), selected), null);
  assert.equal(parseReviewPairing(JSON.stringify({ homoraReview: 1, url: 'http://homora.example.test', token }), 'http://homora.example.test'), null);
});
