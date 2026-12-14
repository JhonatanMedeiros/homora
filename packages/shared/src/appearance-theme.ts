/**
 * A theme is the visual part of an appearance, without the measured facts of a picture: it names
 * its wallpaper by a server-owned id, and the server supplies what it measured when it is used.
 */
import { blend, hexToRgb, rgbToHex } from '@homora/utils';
import {
  APPEARANCE_VERSION,
  CARD_OPACITY_MAX,
  DEFAULT_APPEARANCE,
  IMAGE_DIM_MAX,
  IMAGE_DIM_STEP,
  isImageDim,
  isImagePosition,
  isRecordObject,
  parseAppearance,
  type Appearance,
  type ImagePosition,
} from './appearance.js';
import { contrastProblems } from './appearance-contrast.js';

export const ASSET_ID = /^[0-9a-f]{32}$/;
/** The dimming a picture gets until someone chooses another. */
export const DEFAULT_IMAGE_DIM = 40;

export type WallpaperChoice = { asset: string; position: ImagePosition; dim: number };

export type ThemeSettings = Omit<Appearance, 'version' | 'image'> & {
  wallpaper: WallpaperChoice | null;
};

/** What the server measured about a stored picture. */
export type AssetFacts = {
  id: string;
  average: string;
  width: number;
  height: number;
  bytes: number;
  originalBytes: number;
};

export type AssetLookup = (id: string) => AssetFacts | undefined;

export const DEFAULT_THEME_SETTINGS: ThemeSettings = settingsOf(DEFAULT_APPEARANCE);

export function parseWallpaperChoice(input: unknown): WallpaperChoice | null {
  if (!isRecordObject(input) || Object.keys(input).length !== 3) return null;
  const { asset, position, dim } = input;
  if (typeof asset !== 'string' || !ASSET_ID.test(asset)) return null;
  return isImagePosition(position) && isImageDim(dim) ? { asset, position, dim } : null;
}

export function settingsOf(appearance: Appearance): ThemeSettings {
  const { version: _version, image, ...visual } = appearance;
  return {
    ...visual,
    wallpaper: image
      ? { asset: image.name.slice(0, -'.webp'.length), position: image.position, dim: image.dim }
      : null,
  };
}

/** A missing picture leaves the background of the theme, which is always readable on its own. */
export function appearanceOf(settings: ThemeSettings, assets: AssetLookup): Appearance {
  const { wallpaper, ...visual } = settings;
  const facts = wallpaper ? assets(wallpaper.asset) : undefined;
  return {
    ...visual,
    version: APPEARANCE_VERSION,
    image:
      wallpaper && facts
        ? {
            name: `${facts.id}.webp`,
            dim: wallpaper.dim,
            position: wallpaper.position,
            average: facts.average,
            width: facts.width,
            height: facts.height,
            bytes: facts.bytes,
            originalBytes: facts.originalBytes,
          }
        : null,
  };
}

/** Parses untrusted theme settings. Only canonical values are accepted. */
export function parseThemeSettings(input: unknown): ThemeSettings | null {
  if (!isRecordObject(input)) return null;
  const { wallpaper, ...visual } = input;
  if ('version' in visual || 'image' in visual) return null;
  const parsed = parseAppearance({ ...visual, version: APPEARANCE_VERSION, image: null });
  if (!parsed) return null;
  if (wallpaper === null || wallpaper === undefined) return settingsOf(parsed);
  const choice = parseWallpaperChoice(wallpaper);
  return choice ? { ...settingsOf(parsed), wallpaper: choice } : null;
}

/** The accent mixed toward black or white, the nearest amount first. */
function accentShades(color: string): string[] {
  const rgb = hexToRgb(color);
  const shades: string[] = [];
  for (let step = 1; step <= 16; step += 1)
    for (const target of [
      [0, 0, 0],
      [255, 255, 255],
    ] as const)
      shades.push(rgbToHex(blend(rgb, target, step / 20)));
  return shades;
}

/**
 * The smallest change that makes an appearance readable, or null when none of the usual ones does.
 * It is only offered: nothing is applied without the person choosing it.
 */
export function suggestReadable(appearance: Appearance): Partial<Appearance> | null {
  const readable = (patch: Partial<Appearance>) =>
    contrastProblems({ ...appearance, ...patch }).length === 0;
  const patches: Partial<Appearance>[] = [];
  if (appearance.image)
    for (
      let dim = appearance.image.dim + IMAGE_DIM_STEP;
      dim <= IMAGE_DIM_MAX;
      dim += IMAGE_DIM_STEP
    )
      patches.push({ image: { ...appearance.image, dim } });
  if (appearance.cardOpacity < CARD_OPACITY_MAX) patches.push({ cardOpacity: CARD_OPACITY_MAX });
  if (appearance.accent === 'custom' && appearance.customAccent)
    patches.push(
      ...accentShades(appearance.customAccent).map((customAccent) => ({ customAccent })),
    );
  if (appearance.background === 'custom')
    patches.push({ background: 'flat', customBackground: undefined });
  const direct = patches.find((patch) => readable(patch));
  if (direct) return direct;
  // Two problems at once: a readable background first, then the nearest accent on it.
  const base: Partial<Appearance> = {
    cardOpacity: CARD_OPACITY_MAX,
    ...(appearance.image ? { image: { ...appearance.image, dim: IMAGE_DIM_MAX } } : {}),
    ...(appearance.background === 'custom'
      ? { background: 'flat' as const, customBackground: undefined }
      : {}),
  };
  if (readable(base)) return base;
  if (appearance.accent !== 'custom' || !appearance.customAccent) return null;
  for (const customAccent of accentShades(appearance.customAccent)) {
    const patch = { ...base, customAccent };
    if (readable(patch)) return patch;
  }
  return null;
}
