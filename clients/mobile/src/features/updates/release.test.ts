import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isDue, isNewer, parseUpdateCheck, readRelease, readSha256Digest } from './release.ts';

const page = 'https://github.com/JhonatanMedeiros/homora/releases/tag/v1.2.3';
const downloadUrl =
  'https://github.com/JhonatanMedeiros/homora/releases/download/v1.2.3/homora-phone-1.2.3.apk';
const sha256 = 'ab'.repeat(32);
const asset = {
  name: 'homora-phone-1.2.3.apk',
  browser_download_url: downloadUrl,
  size: 4096,
  digest: `sha256:${sha256}`,
};
const answer = {
  tag_name: 'v1.2.3',
  html_url: page,
  draft: false,
  prerelease: false,
  assets: [asset],
};

test('offers only a final release of the project with the phone app', () => {
  assert.deepEqual(readRelease(answer), {
    version: '1.2.3',
    page,
    downloadUrl,
    size: 4096,
    sha256,
  });
  for (const change of [
    { assets: [] },
    { assets: [{ name: 'homora-watch-1.2.3.apk', browser_download_url: downloadUrl }] },
    { assets: [{ name: asset.name }] },
    {
      assets: [
        {
          ...asset,
          browser_download_url: 'https://example.com/homora-phone-1.2.3.apk',
        },
      ],
    },
    {
      assets: [
        {
          ...asset,
          browser_download_url:
            'http://github.com/JhonatanMedeiros/homora/releases/download/v1.2.3/homora-phone-1.2.3.apk',
        },
      ],
    },
    {
      assets: [
        {
          ...asset,
          browser_download_url: `${downloadUrl}?raw=1`,
        },
      ],
    },
    {
      assets: [
        {
          ...asset,
          browser_download_url:
            'https://github.com/JhonatanMedeiros/homora/releases/download/v1.2.3/other.apk',
        },
      ],
    },
    {
      assets: [
        {
          ...asset,
          browser_download_url:
            'https://github.com/JhonatanMedeiros/homora/releases/download/v9.9.9/homora-phone-1.2.3.apk',
        },
      ],
    },
    {
      assets: [
        {
          ...asset,
          browser_download_url:
            'https://user:pass@github.com/JhonatanMedeiros/homora/releases/download/v1.2.3/homora-phone-1.2.3.apk',
        },
      ],
    },
    { draft: true },
    { prerelease: true },
    { tag_name: 'nightly' },
    { html_url: 'https://example.com/releases/tag/v1.2.3' },
  ])
    assert.equal(readRelease({ ...answer, ...change }), null, JSON.stringify(change));
  assert.equal(readRelease(null), null);
});

test('keeps a release when the digest or size is missing and reads sha256 only', () => {
  assert.deepEqual(
    readRelease({ ...answer, assets: [{ ...asset, digest: undefined, size: undefined }] }),
    {
      version: '1.2.3',
      page,
      downloadUrl,
    },
  );
  const withoutDigest = readRelease({
    ...answer,
    assets: [{ ...asset, digest: 'md5:abcd', size: -1 }],
  });
  assert.equal(withoutDigest?.sha256, undefined);
  assert.equal(withoutDigest?.size, undefined);
  assert.equal(readSha256Digest(`sha256:${'AB'.repeat(32)}`), 'ab'.repeat(32));
  assert.equal(readSha256Digest(`  sha256:${'CD'.repeat(32)}`), 'cd'.repeat(32));
  assert.equal(readSha256Digest('sha256:abc'), undefined);
  assert.equal(readSha256Digest(null), undefined);
  assert.equal(
    readRelease({ ...answer, assets: [{ ...asset, digest: `sha256:${'AB'.repeat(32)}` }] })?.sha256,
    'ab'.repeat(32),
  );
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

  const legacy = {
    checkedAt: 5,
    release: { version: '1.2.3', page, note: 'old' },
    dismissed: '1.0.0',
  };
  assert.deepEqual(parseUpdateCheck(JSON.stringify(legacy)), {
    checkedAt: 5,
    release: { version: '1.2.3', page },
    dismissed: '1.0.0',
  });

  const modern = {
    checkedAt: 6,
    release: { version: '1.2.3', page, downloadUrl, size: 4096, sha256: 'AB'.repeat(32) },
    dismissed: null,
  };
  assert.deepEqual(parseUpdateCheck(JSON.stringify(modern)).release, {
    version: '1.2.3',
    page,
    downloadUrl,
    size: 4096,
    sha256,
  });

  const damaged = {
    checkedAt: 7,
    release: { version: '1.2.3', page, downloadUrl, size: 1.5, sha256: 'nope' },
  };
  assert.deepEqual(parseUpdateCheck(JSON.stringify(damaged)).release, {
    version: '1.2.3',
    page,
    downloadUrl,
  });

  const poisoned = {
    checkedAt: 8,
    release: { version: '1.2.3', page, downloadUrl: 'https://evil.example/homora-phone-1.2.3.apk' },
  };
  assert.equal(parseUpdateCheck(JSON.stringify(poisoned)).release, null);
});
