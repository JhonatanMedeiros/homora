/**
 * Instance-wide appearance (accent, page background, surfaces, card shape) and its parser. The
 * contrast policy that gates it is in `appearance-contrast.ts`. Pure functions only: the backend
 * validates with them before saving and the UI runs the very same check live, so both agree.
 */
import { isHexColor } from '@homora/utils';
import {
  ACCENT_IDS,
  BACKGROUND_IDS,
  BLUR_STRENGTHS,
  BORDER_STRENGTHS,
  CORNER_RADII,
  SPACINGS,
  SURFACE_TONES,
  type AccentId,
  type BlurStrength,
  type BorderStrength,
  type CornerRadius,
  type Spacing,
  type SurfaceTone,
  type ThemeName,
} from './appearance-presets.js';

export * from './appearance-presets.js';
export * from './appearance-contrast.js';

/**
 * Version 2 added the optional background image; version 1 values are read as `image: null`.
 * The optional fields below are left out while they hold their default, so a value that does not
 * use them is exactly the one older releases wrote.
 */
export const APPEARANCE_VERSION = 2;
export const APPEARANCE_KEY = 'appearance';

export const CARD_OPACITY_MIN = 60;
export const CARD_OPACITY_MAX = 100;
export const CARD_OPACITY_STEP = 5;

export const IMAGE_POSITIONS = ['fill', 'fit', 'tile'] as const;
export type ImagePosition = (typeof IMAGE_POSITIONS)[number];
export const IMAGE_DIM_MAX = 80;
export const IMAGE_DIM_STEP = 5;
export const IMAGE_MAX_BYTES = 2 * 1024 * 1024;
export const IMAGE_MAX_SIDE = 1920;
/** The served name is random per upload; it is the only thing that locates the file. */
export const IMAGE_NAME = /^[0-9a-f]{32}\.webp$/;

/**
 * A processed background image. Only `dim` and `position` are chosen by the user; the rest is
 * measured by the server when the image is uploaded, and the server ignores what a client sends.
 */
export type BackgroundImage = {
  name: string;
  /** Percent the picture fades toward the page colour, 0 to 80. */
  dim: number;
  position: ImagePosition;
  /** Mean colour of the processed picture, `#rrggbb`; feeds the contrast gate. */
  average: string;
  width: number;
  height: number;
  bytes: number;
  originalBytes: number;
};

export const BACKGROUND_CHOICES = [...BACKGROUND_IDS, 'custom'] as const;
export type BackgroundChoice = (typeof BACKGROUND_CHOICES)[number];

/** Two colours per theme, painted as the same diagonal gradient the presets use. */
export type CustomBackground = Record<ThemeName, [string, string]>;

export type Appearance = {
  version: typeof APPEARANCE_VERSION;
  /** A preset id, or `custom` together with `customAccent`. */
  accent: AccentId | 'custom';
  /** `#rrggbb`; only meaningful (and only stored) when `accent` is `custom`. */
  customAccent: string | null;
  /** A preset id, or `custom` together with `customBackground`. */
  background: BackgroundChoice;
  /** Percent, 60 to 100 in steps of 5. */
  cardOpacity: number;
  blur: boolean;
  /** When set it replaces the background preset. */
  image: BackgroundImage | null;
  customBackground?: CustomBackground;
  surface?: Exclude<SurfaceTone, 'default'>;
  border?: Exclude<BorderStrength, 'default'>;
  radius?: Exclude<CornerRadius, 'default'>;
  spacing?: Exclude<Spacing, 'default'>;
  blurStrength?: Exclude<BlurStrength, 'default'>;
};

export const DEFAULT_APPEARANCE: Appearance = {
  version: APPEARANCE_VERSION,
  accent: 'ember',
  customAccent: null,
  background: 'flat',
  cardOpacity: 100,
  blur: false,
  image: null,
};

/** The optional fields and the values each accepts; `default` is stored as absent. */
const OPTIONAL_CHOICES = {
  surface: SURFACE_TONES,
  border: BORDER_STRENGTHS,
  radius: CORNER_RADII,
  spacing: SPACINGS,
  blurStrength: BLUR_STRENGTHS,
} as const;

const BASE_KEYS = [
  'version',
  'accent',
  'customAccent',
  'background',
  'cardOpacity',
  'blur',
  'image',
];
const ALLOWED_KEYS = new Set([...BASE_KEYS, 'customBackground', ...Object.keys(OPTIONAL_CHOICES)]);

export const isRecordObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The two colours of one theme's gradient. */
const parseStops = (value: unknown): [string, string] | null =>
  Array.isArray(value) && value.length === 2 && value.every((item) => isHexColor(item))
    ? [String(value[0]).toLowerCase(), String(value[1]).toLowerCase()]
    : null;

function parseCustomBackground(input: unknown): CustomBackground | null {
  if (!isRecordObject(input) || Object.keys(input).length !== 2) return null;
  const light = parseStops(input.light);
  const dark = parseStops(input.dark);
  return light && dark ? { light, dark } : null;
}

function parseAccent(raw: Record<string, unknown>) {
  const { accent, customAccent } = raw;
  if (accent === 'custom')
    return isHexColor(customAccent)
      ? { accent: 'custom' as const, customAccent: customAccent.toLowerCase() }
      : null;
  if (!(ACCENT_IDS as readonly unknown[]).includes(accent)) return null;
  if (customAccent !== undefined && customAccent !== null) return null;
  return { accent: accent as AccentId, customAccent: null };
}

/** Parses untrusted data. Returns `null` for anything that is not a valid, canonical appearance. */
export function parseAppearance(input: unknown): Appearance | null {
  if (!isRecordObject(input)) return null;
  const raw = input;
  if (Object.keys(raw).some((key) => !ALLOWED_KEYS.has(key))) return null;
  if (raw.version !== 1 && raw.version !== APPEARANCE_VERSION) return null;
  if (raw.version === 1 && raw.image !== undefined) return null;
  const accent = parseAccent(raw);
  if (!accent) return null;
  if (!(BACKGROUND_CHOICES as readonly unknown[]).includes(raw.background)) return null;
  const opacity = raw.cardOpacity;
  if (
    typeof opacity !== 'number' ||
    !Number.isInteger(opacity) ||
    opacity < CARD_OPACITY_MIN ||
    opacity > CARD_OPACITY_MAX ||
    (opacity - CARD_OPACITY_MIN) % CARD_OPACITY_STEP !== 0
  )
    return null;
  if (typeof raw.blur !== 'boolean') return null;
  const image = raw.image === undefined || raw.image === null ? null : parseImage(raw.image);
  if (raw.image !== undefined && raw.image !== null && !image) return null;
  const optional: Record<string, unknown> = {};
  for (const [key, choices] of Object.entries(OPTIONAL_CHOICES)) {
    const value = raw[key];
    if (value === undefined) continue;
    if (!(choices as readonly unknown[]).includes(value)) return null;
    if (value !== 'default') optional[key] = value;
  }
  if (raw.background === 'custom') {
    const colors = parseCustomBackground(raw.customBackground);
    if (!colors) return null;
    optional.customBackground = colors;
  } else if (raw.customBackground !== undefined) return null;
  return {
    version: APPEARANCE_VERSION,
    ...accent,
    background: raw.background as BackgroundChoice,
    cardOpacity: opacity,
    blur: raw.blur,
    image,
    ...(optional as Partial<Appearance>),
  };
}

export const isImageDim = (value: unknown): value is number =>
  typeof value === 'number' &&
  Number.isInteger(value) &&
  value >= 0 &&
  value <= IMAGE_DIM_MAX &&
  value % IMAGE_DIM_STEP === 0;

export const isImagePosition = (value: unknown): value is ImagePosition =>
  (IMAGE_POSITIONS as readonly unknown[]).includes(value);

function parseImage(input: unknown): BackgroundImage | null {
  if (!isRecordObject(input)) return null;
  const raw = input;
  const keys = ['name', 'dim', 'position', 'average', 'width', 'height', 'bytes', 'originalBytes'];
  if (Object.keys(raw).length !== keys.length || keys.some((key) => !(key in raw))) return null;
  const { name, dim, position, average, width, height, bytes, originalBytes } = raw;
  if (typeof name !== 'string' || !IMAGE_NAME.test(name)) return null;
  if (!isImageDim(dim) || !isImagePosition(position)) return null;
  if (!isHexColor(average)) return null;
  for (const size of [width, height])
    if (!Number.isInteger(size) || (size as number) < 1 || (size as number) > IMAGE_MAX_SIDE)
      return null;
  for (const count of [bytes, originalBytes])
    if (!Number.isInteger(count) || (count as number) < 1 || (count as number) > 100_000_000)
      return null;
  return {
    name,
    dim,
    position,
    average: average.toLowerCase(),
    width: width as number,
    height: height as number,
    bytes: bytes as number,
    originalBytes: originalBytes as number,
  };
}
