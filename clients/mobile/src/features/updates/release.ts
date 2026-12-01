/** The latest published release of the project. */
export const LATEST_RELEASE_URL =
  'https://api.github.com/repos/JhonatanMedeiros/homora/releases/latest';
const PAGES = 'https://github.com/JhonatanMedeiros/homora/releases/';
const EVERY_MS = 24 * 3_600_000;

export type Release = { version: string; page: string };

export type UpdateCheck = {
  checkedAt: number;
  release: Release | null;
  /** The version whose notice the person closed. */
  dismissed: string | null;
};

const VERSION = /^(\d+)\.(\d+)\.(\d+)(-[0-9A-Za-z.-]+)?$/;

const isRelease = (value: unknown): value is Release => {
  const release = value as Partial<Release> | null | undefined;
  return (
    typeof release?.version === 'string' &&
    VERSION.test(release.version) &&
    typeof release.page === 'string' &&
    release.page.startsWith(PAGES)
  );
};

/** Null unless the answer is a final release of the project that carries the phone app. */
export function readRelease(body: unknown): Release | null {
  const value = body as Record<string, unknown> | null;
  const tag = value?.tag_name;
  if (!value || typeof tag !== 'string' || value.draft === true || value.prerelease === true)
    return null;
  const release = { version: tag.replace(/^v/, ''), page: value.html_url };
  if (!isRelease(release)) return null;
  const file = `homora-phone-${release.version}.apk`;
  const assets = Array.isArray(value.assets) ? (value.assets as { name?: unknown }[]) : [];
  return assets.some((asset) => asset?.name === file) ? release : null;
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
    release: isRelease(value?.release) ? value.release : null,
    dismissed: typeof value?.dismissed === 'string' ? value.dismissed : null,
  };
}
