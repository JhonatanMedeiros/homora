import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isDue, isNewer, parseUpdateCheck, readRelease } from './release.ts';

const page = 'https://github.com/JhonatanMedeiros/homora/releases/tag/v1.2.3';
const answer = {
  tag_name: 'v1.2.3',
  html_url: page,
  draft: false,
  prerelease: false,
  assets: [{ name: 'homora-phone-1.2.3.apk' }],
};

test('offers only a final release of the project with the phone app', () => {
  assert.deepEqual(readRelease(answer), { version: '1.2.3', page });
  for (const change of [
    { assets: [] },
    { assets: [{ name: 'homora-watch-1.2.3.apk' }] },
    { draft: true },
    { prerelease: true },
    { tag_name: 'nightly' },
    { html_url: 'https://example.com/releases/tag/v1.2.3' },
  ])
    assert.equal(readRelease({ ...answer, ...change }), null, JSON.stringify(change));
  assert.equal(readRelease(null), null);
});

test('compares versions by their numbers', () => {
  assert.equal(isNewer('0.10.0', '0.9.1'), true);
  assert.equal(isNewer('1.0.0', '1.0.0'), false);
  assert.equal(isNewer('0.8.0', '0.9.0'), false);
  assert.equal(isNewer('1.0.0', '1.0.0-rc.1'), true);
  assert.equal(isNewer('x', '1.0.0'), false);
});

test('asks once a day and reads only what it can trust', () => {
  const day = 24 * 3_600_000;
  const never = parseUpdateCheck('{');
  assert.deepEqual(never, { checkedAt: 0, release: null, dismissed: null });
  assert.equal(isDue(never, day), true);
  assert.equal(isDue({ ...never, checkedAt: day }, day + 1), false);
  assert.equal(isDue({ ...never, checkedAt: 2 * day }, day), true);
  const stored = { checkedAt: 1, release: { version: '1.0.0', page: 'https://example.com' } };
  assert.equal(parseUpdateCheck(JSON.stringify(stored)).release, null);
});
