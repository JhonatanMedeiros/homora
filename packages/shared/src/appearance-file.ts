/**
 * A theme as a file to share. It carries only how things look: no services, links, credentials,
 * identifiers of the installation, browser preferences, places or weather settings. Pictures are
 * named by their content hash and, like the stylesheet, travel only when asked for.
 */
import { isRecordObject, isImageDim, isImagePosition, type ImagePosition } from './appearance.js';
import { parseThemeName } from './appearance-catalog.js';
import { parseThemeSettings, type AssetFacts, type ThemeSettings } from './appearance-theme.js';
import { customCssProblem, type CustomCssProblem } from './custom-css.js';

export const THEME_FILE_FORMAT = 'homora-theme';
export const THEME_FILE_VERSION = 1;
/** One processed picture and a stylesheet, with room for the encoding. */
export const THEME_FILE_MAX_BYTES = 4 * 1024 * 1024;

const HASH = /^[0-9a-f]{64}$/;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

export type ThemeFileWallpaper = { sha256: string; position: ImagePosition; dim: number };

export type ThemeFile = {
  format: typeof THEME_FILE_FORMAT;
  version: typeof THEME_FILE_VERSION;
  name: string;
  settings: Omit<ThemeSettings, 'wallpaper'> & { wallpaper: ThemeFileWallpaper | null };
  wallpapers?: { sha256: string; data: string }[];
  css?: string;
};

export type ParsedThemeFile = {
  name: string;
  /** Everything but the picture, which the server stores before it can be referred to. */
  settings: ThemeSettings;
  wallpaper: ThemeFileWallpaper | null;
  /** Base64 of the picture the settings refer to, when the file brought it. */
  image: string | null;
  css: string | null;
  /** Why the stylesheet of the file was left out; the rest can still be imported. */
  cssProblem: CustomCssProblem | null;
};

export type ThemeFileError = 'theme-file-invalid' | 'theme-file-version';

const FILE_KEYS = new Set(['format', 'version', 'name', 'settings', 'wallpapers', 'css']);

function parseReference(input: unknown): ThemeFileWallpaper | null {
  if (!isRecordObject(input) || Object.keys(input).length !== 3) return null;
  const { sha256, position, dim } = input;
  if (typeof sha256 !== 'string' || !HASH.test(sha256)) return null;
  return isImagePosition(position) && isImageDim(dim) ? { sha256, position, dim } : null;
}

/** At most one picture, the one the settings name. */
function parseImages(input: unknown, wanted: string | undefined): string | null | undefined {
  if (input === undefined) return null;
  if (!Array.isArray(input) || input.length > 1) return undefined;
  if (input.length === 0) return null;
  const entry: unknown = input[0];
  if (!isRecordObject(entry) || Object.keys(entry).length !== 2) return undefined;
  const { sha256, data } = entry;
  if (sha256 !== wanted || typeof data !== 'string' || !BASE64.test(data)) return undefined;
  return data;
}

export function parseThemeFile(input: unknown): ParsedThemeFile | ThemeFileError {
  const invalid = 'theme-file-invalid';
  if (!isRecordObject(input) || input.format !== THEME_FILE_FORMAT) return invalid;
  if (input.version !== THEME_FILE_VERSION) return 'theme-file-version';
  if (Object.keys(input).some((key) => !FILE_KEYS.has(key))) return invalid;
  const name = parseThemeName(input.name);
  if (!name || !isRecordObject(input.settings)) return invalid;
  const { wallpaper: reference, ...visual } = input.settings;
  const settings = parseThemeSettings({ ...visual, wallpaper: null });
  const wallpaper = reference === null ? null : parseReference(reference);
  if (!settings || (reference !== null && !wallpaper)) return invalid;
  const image = parseImages(input.wallpapers, wallpaper?.sha256);
  if (image === undefined) return invalid;
  const { css } = input;
  if (css !== undefined && typeof css !== 'string') return invalid;
  const cssProblem = css === undefined ? null : customCssProblem(css);
  return {
    name,
    settings,
    wallpaper,
    image,
    css: css === undefined || cssProblem ? null : css,
    cssProblem,
  };
}

/** What reading a file shows before anything is saved. */
export type ThemeImport = {
  name: string;
  settings: ThemeSettings;
  /** The measured facts of the picture that was kept aside, if the file brought one. */
  assets: AssetFacts[];
  css: string | null;
  cssProblem: CustomCssProblem | null;
  /** The theme had a picture that did not travel with the file. */
  missingWallpaper: boolean;
  nameTaken: boolean;
};
