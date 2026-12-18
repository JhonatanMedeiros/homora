/** The latest published release of the project. */
export const LATEST_RELEASE_URL =
  'https://api.github.com/repos/JhonatanMedeiros/homora/releases/latest';

/**
 * Phone APKs are fetched only from this prefix. GitHub's API puts `browser_download_url` here;
 * anything else is refused, including a page that merely links somewhere else.
 */
export const DOWNLOAD_ROOT = 'https://github.com/JhonatanMedeiros/homora/releases/download/';

const PAGES = 'https://github.com/JhonatanMedeiros/homora/releases/';
const EVERY_MS = 24 * 3_600_000;
const VERSION = /^(\d+)\.(\d+)\.(\d+)(-[0-9A-Za-z.-]+)?$/;
const SHA256_HEX = /^[0-9a-f]{64}$/;
const TAG = /^[A-Za-z0-9._-]+$/;

export type Release = {
  version: string;
  page: string;
  /**
   * Absent in a check saved before the app could download. When present, it is the phone APK on
   * `DOWNLOAD_ROOT`.
   */
  downloadUrl?: string;
  /** Bytes, when the release says how big the file is. */
  size?: number;
  /** Lowercase hex SHA-256, when the asset digest is `sha256:<hex>`. */
  sha256?: string;
};

export type UpdateCheck = {
  checkedAt: number;
  release: Release | null;
  /** The version whose notice the person closed. */
  dismissed: string | null;
};

const phoneFile = (version: string) => `homora-phone-${version}.apk`;

/**
 * True when `url` is exactly one release asset of this repository: the prefix, a single tag, and
 * the phone file for `version`. Query strings, other hosts and extra path segments fail.
 */
export function isPhoneDownloadUrl(url: string, version: string): boolean {
  if (!url.startsWith(DOWNLOAD_ROOT)) return false;
  const rest = url.slice(DOWNLOAD_ROOT.length);
  const slash = rest.indexOf('/');
  if (slash <= 0) return false;
  const tag = rest.slice(0, slash);
  const name = rest.slice(slash + 1);
  return TAG.test(tag) && name === phoneFile(version) && url === `${DOWNLOAD_ROOT}${tag}/${name}`;
}

const readByteSize = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : undefined;

/** The hex of a GitHub `sha256:<hex>` digest, or nothing when the field is absent or other. */
export function readSha256Digest(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const digest = value.trim();
  const hex = digest.startsWith('sha256:') ? digest.slice('sha256:'.length) : '';
  return SHA256_HEX.test(hex.toLowerCase()) && hex.length === 64 ? hex.toLowerCase() : undefined;
}

const storedSha256 = (value: unknown): string | undefined =>
  typeof value === 'string' && SHA256_HEX.test(value.toLowerCase())
    ? value.toLowerCase()
    : undefined;

/** A release this app is willing to remember. Optional fields from an older file may be missing. */
function storedRelease(value: unknown): Release | null {
  const release = value as Partial<Release> | null | undefined;
  if (
    typeof release?.version !== 'string' ||
    !VERSION.test(release.version) ||
    typeof release.page !== 'string' ||
    !release.page.startsWith(PAGES)
  )
    return null;
  if (
    release.downloadUrl !== undefined &&
    (typeof release.downloadUrl !== 'string' ||
      !isPhoneDownloadUrl(release.downloadUrl, release.version))
  )
    return null;
  const stored: Release = { version: release.version, page: release.page };
  if (typeof release.downloadUrl === 'string') stored.downloadUrl = release.downloadUrl;
  // A damaged optional field is dropped. The page is still safe to show; a bad URL is not.
  const size = readByteSize(release.size);
  if (size !== undefined) stored.size = size;
  const sha256 = storedSha256(release.sha256);
  if (sha256) stored.sha256 = sha256;
  return stored;
}

/** Null unless the answer is a final release of the project that carries the phone app. */
export function readRelease(body: unknown): Release | null {
  const value = body as Record<string, unknown> | null;
  const tag = value?.tag_name;
  if (!value || typeof tag !== 'string' || value.draft === true || value.prerelease === true)
    return null;
  const version = tag.replace(/^v/, '');
  const known = storedRelease({ version, page: value.html_url });
  if (!known) return null;
  const file = phoneFile(version);
  const assets = Array.isArray(value.assets) ? (value.assets as Record<string, unknown>[]) : [];
  const asset = assets.find((item) => item?.name === file);
  // The tag in the URL is the published tag, not a tag we invent from the version.
  const downloadUrl = `${DOWNLOAD_ROOT}${tag}/${file}`;
  if (
    !asset ||
    asset.browser_download_url !== downloadUrl ||
    !isPhoneDownloadUrl(downloadUrl, version)
  )
    return null;
  const release: Release = { version, page: known.page, downloadUrl };
  const size = readByteSize(asset.size);
  if (size !== undefined) release.size = size;
  const sha256 = readSha256Digest(asset.digest);
  if (sha256) release.sha256 = sha256;
  return release;
}

/** Compares the numbers; a final version is newer than its own pre-release. */
export function isNewer(offered: string, installed: string): boolean {
  const a = VERSION.exec(offered);
  const b = VERSION.exec(installed);
  if (!a || !b) return false;
  for (const part of [1, 2, 3]) {
    const difference = Number(a[part]) - Number(b[part]);
    if (difference !== 0) return difference > 0;
  }
  return !a[4] && Boolean(b[4]);
}

/** Once a day, also when the clock moved back. */
export const isDue = ({ checkedAt }: UpdateCheck, now: number) =>
  now - checkedAt >= EVERY_MS || checkedAt > now;

export function parseUpdateCheck(text: string | null): UpdateCheck {
  let value: Partial<UpdateCheck> | null = null;
  try {
    value = JSON.parse(text ?? 'null') as Partial<UpdateCheck> | null;
  } catch {
    // An unreadable file counts as never checked.
  }
  return {
    checkedAt: typeof value?.checkedAt === 'number' ? value.checkedAt : 0,
    release: storedRelease(value?.release),
    dismissed: typeof value?.dismissed === 'string' ? value.dismissed : null,
  };
}
