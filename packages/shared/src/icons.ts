/**
 * The icons a person uploaded, referred to by a server-owned id as `upload:<id>`. In portable
 * files they travel as `upload-sha256:<hash>` of their content, never by id.
 */
export const UPLOADED_ICON = /^upload:([0-9a-f]{32})$/;
export const PORTABLE_ICON = /^upload-sha256:([0-9a-f]{64})$/;

export const uploadedIconId = (value: string | undefined) =>
  UPLOADED_ICON.exec(value ?? '')?.[1] ?? null;

/** Per file, per SVG, per batch of files and per library. */
export const ICON_FILE_MAX_BYTES = 512 * 1024;
export const ICON_SVG_MAX_BYTES = 200 * 1024;
export const ICON_BATCH_MAX_BYTES = 6 * 1024 * 1024;
export const ICON_BATCH_MAX = 100;
export const ICON_LIBRARY_MAX = 500;
export const ICON_NAME_MAX = 60;
export const ICON_MAX_SIDE = 256;
/** The request carries files as base64, a third larger than they are. */
export const ICON_REQUEST_MAX_BYTES = 9 * 1024 * 1024;

/** Which backing an icon needs: a dark one is lost on a dark card, a light one on a light card. */
export type IconTone = 'dark' | 'light' | 'neutral';

export type IconUse = { id: number; name: string };

export type IconView = {
  id: string;
  name: string;
  width: number;
  height: number;
  bytes: number;
  tone: IconTone;
  /** Changes with the picture, so a replaced icon is fetched again. */
  version: string;
  /** The cards that show it. */
  uses: IconUse[];
};

export const ICON_REJECTIONS = [
  'type',
  'too-large',
  'dimensions',
  'animated',
  'invalid',
  'svg-unsafe',
  'path',
  'link',
  'nested',
  'encrypted',
] as const;
export type IconRejection = (typeof ICON_REJECTIONS)[number];

export type IconCandidate = {
  /** Names the file, and the entry of an archive, within the batch that was sent. */
  key: string;
  name: string;
  status: 'valid' | 'duplicate' | 'collision' | 'rejected';
  reason?: IconRejection;
  /** The icon with the same content (duplicate) or the same name (collision). */
  existing?: { id: string; name: string };
  /** The processed picture as a data URL. */
  preview?: string;
};

export type IconFile = { name: string; data: string };
export type IconChoice = {
  key: string;
  name: string;
  /** Give the new icon to this card. */
  assignTo?: number;
};

/** The same name in another letter case is the same name. */
export const sameIconName = (a: string, b: string) =>
  a.trim().toLocaleLowerCase('en') === b.trim().toLocaleLowerCase('en');

export function parseIconName(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const name = input.trim().replaceAll(/\s+/g, ' ');
  return name.length > 0 && name.length <= ICON_NAME_MAX && !/\p{Cc}/u.test(name) ? name : null;
}

/** A name from a file name: no folder, no extension. */
export const iconNameFrom = (file: string) =>
  parseIconName(
    file
      .replace(/^.*[/\\]/, '')
      .replace(/\.[^.]*$/, '')
      .replaceAll(/\p{Cc}/gu, '')
      .slice(0, ICON_NAME_MAX),
  ) ?? 'icon';
