/**
 * The bounded values a theme is made of. Each colour a theme can put behind text is listed here as
 * sRGB hex, so the contrast policy measures what the stylesheet paints.
 */

export type ThemeName = 'light' | 'dark';
type Pair = Record<ThemeName, string>;

export const ACCENT_IDS = ['ember', 'moss', 'sky', 'rose', 'violet', 'slate'] as const;
export type AccentId = (typeof ACCENT_IDS)[number];

/**
 * `ember` is the shipped look: it emits no override. Its pair is the accent as it appears on
 * the page (the `--accent-text` token), which is what the contrast check measures.
 */
export const ACCENT_PRESETS: Record<AccentId, Pair> = {
  ember: { light: '#b45000', dark: '#fb9f44' },
  moss: { light: '#4d7c0f', dark: '#a3c64a' },
  sky: { light: '#0369a1', dark: '#5cb8f0' },
  rose: { light: '#be185d', dark: '#f27fae' },
  violet: { light: '#6d28d9', dark: '#a78bfa' },
  slate: { light: '#475569', dark: '#94a3b8' },
};

export const BACKGROUND_IDS = [
  'flat',
  'dusk',
  'ember-glow',
  'forest',
  'ocean',
  'sand-light',
] as const;
export type BackgroundId = (typeof BACKGROUND_IDS)[number];

/** `null` stops mean "the theme's own background" (no gradient). */
export const BACKGROUND_PRESETS: Record<BackgroundId, Record<ThemeName, string[]> | null> = {
  flat: null,
  dusk: { light: ['#ece8f5', '#f6e9ee'], dark: ['#15122a', '#2a1633'] },
  'ember-glow': { light: ['#fbefe1', '#f7e3d1'], dark: ['#1c1210', '#2b1608'] },
  forest: { light: ['#e8f0e4', '#dfeadb'], dark: ['#0e1a14', '#14261b'] },
  ocean: { light: ['#e4eef5', '#d9e8f2'], dark: ['#0b1622', '#0f2536'] },
  'sand-light': { light: ['#efe6d2', '#e9dec6'], dark: ['#1f1a12', '#2a2216'] },
};

export const SURFACE_TONES = ['default', 'cool', 'warm', 'moss', 'plum', 'black'] as const;
export type SurfaceTone = (typeof SURFACE_TONES)[number];

/** Page and card colour of each tone. `default` mirrors `packages/design-tokens/tokens.json`. */
export const SURFACE_PRESETS: Record<
  SurfaceTone,
  Record<ThemeName, { background: string; card: string }>
> = {
  default: {
    light: { background: '#fbfaf7', card: '#ffffff' },
    dark: { background: '#0e0d0b', card: '#1c1916' },
  },
  cool: {
    light: { background: '#f7f9fc', card: '#ffffff' },
    dark: { background: '#0b0f14', card: '#131a22' },
  },
  warm: {
    light: { background: '#fdf8f1', card: '#fffdf9' },
    dark: { background: '#140f0a', card: '#1f1811' },
  },
  moss: {
    light: { background: '#f7faf5', card: '#fdfffc' },
    dark: { background: '#0c110d', card: '#141c16' },
  },
  plum: {
    light: { background: '#fbf8fd', card: '#fffdff' },
    dark: { background: '#110d15', card: '#1b1521' },
  },
  black: {
    light: { background: '#ffffff', card: '#ffffff' },
    dark: { background: '#000000', card: '#0c0c0c' },
  },
};

/** Text colours; every tone shares them. Mirrors the `ink` and `muted` design tokens. */
export const INK: Pair = { light: '#1a1512', dark: '#f1eeea' };
export const MUTED_INK: Pair = { light: '#635c57', dark: '#a39d98' };

/**
 * The status words and lights (`--success`, `--destructive`, `--warning`, `--info`). A theme never
 * changes them; it may not put anything behind them that hides their meaning.
 */
export const STATUS_COLORS: Record<ThemeName, readonly string[]> = {
  light: ['#006933', '#b71824', '#8a5700', '#0c60a3'],
  dark: ['#56d089', '#ff645f', '#edcc48', '#72b8f2'],
};

/** The default surfaces with the text colours, as the stylesheet ships them. */
export const THEME_SURFACES: Record<
  ThemeName,
  { background: string; card: string; ink: string; muted: string }
> = {
  light: { ...SURFACE_PRESETS.default.light, ink: INK.light, muted: MUTED_INK.light },
  dark: { ...SURFACE_PRESETS.default.dark, ink: INK.dark, muted: MUTED_INK.dark },
};

export const BORDER_STRENGTHS = ['subtle', 'default', 'strong'] as const;
export type BorderStrength = (typeof BORDER_STRENGTHS)[number];
export const BORDER_PRESETS: Record<Exclude<BorderStrength, 'default'>, Pair> = {
  subtle: { light: 'oklch(0.935 0.004 80)', dark: 'oklch(0.255 0.005 60)' },
  strong: { light: 'oklch(0.72 0.012 75)', dark: 'oklch(0.46 0.01 60)' },
};

export const CORNER_RADII = ['none', 'small', 'default', 'large', 'round'] as const;
export type CornerRadius = (typeof CORNER_RADII)[number];
export const RADIUS_PRESETS: Record<Exclude<CornerRadius, 'default'>, string> = {
  none: '0px',
  small: '4px',
  large: '12px',
  round: '16px',
};

/** Spacing inside cards and between them. Control sizes, and so touch targets, never change. */
export const SPACINGS = ['compact', 'default', 'relaxed'] as const;
export type Spacing = (typeof SPACINGS)[number];

export const BLUR_STRENGTHS = ['soft', 'default', 'strong'] as const;
export type BlurStrength = (typeof BLUR_STRENGTHS)[number];
export const BLUR_PRESETS: Record<BlurStrength, string> = {
  soft: 'blur(6px)',
  default: 'blur(12px)',
  strong: 'blur(24px)',
};
