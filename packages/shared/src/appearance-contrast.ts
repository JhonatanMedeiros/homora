/**
 * The contrast policy: every colour a theme can put behind text or the accent, in both themes and
 * for every gradient stop, has to stay readable.
 */
import {
  blend,
  contrastRatio,
  hexToRgb,
  isHexColor,
  relativeLuminance,
  rgbToHex,
  type Rgb,
} from '@homora/utils';
import {
  ACCENT_PRESETS,
  BACKGROUND_PRESETS,
  INK,
  MUTED_INK,
  STATUS_COLORS,
  SURFACE_PRESETS,
  type ThemeName,
} from './appearance-presets.js';
import type { Appearance } from './appearance.js';

export { blend, contrastRatio, hexToRgb, isHexColor, relativeLuminance, rgbToHex, type Rgb };

/** Text colour for a filled accent: whichever of white and black has the higher ratio (never below 4.5). */
export function onAccent(accent: Rgb): '#ffffff' | '#000000' {
  return contrastRatio(accent, [255, 255, 255]) >= contrastRatio(accent, [0, 0, 0])
    ? '#ffffff'
    : '#000000';
}

export const MIN_TEXT_CONTRAST = 4.5;
export const MIN_NON_TEXT_CONTRAST = 3;

export type ContrastProblem = {
  /** Stable code; the UI turns it into a sentence. */
  code: 'accent' | 'ink' | 'muted' | 'status';
  theme: ThemeName;
  /** The surface the colour sits on. */
  on: 'card' | 'page';
  ratio: number;
  required: number;
};

export const accentFor = (appearance: Appearance, theme: ThemeName): string =>
  appearance.accent === 'custom'
    ? (appearance.customAccent ?? ACCENT_PRESETS.ember[theme])
    : ACCENT_PRESETS[appearance.accent][theme];

export const surfacesFor = (appearance: Appearance, theme: ThemeName) => ({
  ...SURFACE_PRESETS[appearance.surface ?? 'default'][theme],
  ink: INK[theme],
  muted: MUTED_INK[theme],
});

/** The gradient the background paints in one theme, or nothing for a flat background. */
export function gradientStops(appearance: Appearance, theme: ThemeName): string[] | null {
  if (appearance.background === 'custom') return appearance.customBackground?.[theme] ?? null;
  return BACKGROUND_PRESETS[appearance.background]?.[theme] ?? null;
}

/** The page colours the background can show, per theme (a flat background is the theme's own). */
export const backgroundStops = (appearance: Appearance, theme: ThemeName): string[] => {
  const page = surfacesFor(appearance, theme).background;
  // The picture fades toward the page colour of each theme, so the same file can serve both.
  if (appearance.image)
    return [
      rgbToHex(
        blend(hexToRgb(page), hexToRgb(appearance.image.average), appearance.image.dim / 100),
      ),
    ];
  return gradientStops(appearance, theme) ?? [page];
};

/**
 * Every combination that has to stay readable, across both themes (the setting is shared by
 * every device) and every colour a gradient can show. Empty means the appearance may be saved.
 */
export function contrastProblems(appearance: Appearance): ContrastProblem[] {
  const worst = new Map<string, ContrastProblem>();
  const add = (problem: ContrastProblem) => {
    const key = `${problem.code}:${problem.theme}:${problem.on}`;
    // Keep only the worst ratio for each kind of problem.
    const current = worst.get(key);
    if (!current || problem.ratio < current.ratio) worst.set(key, problem);
  };
  for (const theme of ['light', 'dark'] as const) {
    const surfaces = surfacesFor(appearance, theme);
    const ink = hexToRgb(surfaces.ink);
    const muted = hexToRgb(surfaces.muted);
    const accent = hexToRgb(accentFor(appearance, theme));
    for (const stop of backgroundStops(appearance, theme)) {
      const page = hexToRgb(stop);
      const card = blend(hexToRgb(surfaces.card), page, appearance.cardOpacity / 100);
      const checks: [ContrastProblem['code'], ContrastProblem['on'], Rgb, Rgb, number][] = [
        ['accent', 'card', accent, card, MIN_NON_TEXT_CONTRAST],
        ['ink', 'card', ink, card, MIN_TEXT_CONTRAST],
        ['muted', 'card', muted, card, MIN_TEXT_CONTRAST],
        ['ink', 'page', ink, page, MIN_TEXT_CONTRAST],
        ['muted', 'page', muted, page, MIN_TEXT_CONTRAST],
        ...STATUS_COLORS[theme].flatMap((color) => {
          const rgb = hexToRgb(color);
          return [
            // Status words sit on cards. On the bare page only their markers have to stand out,
            // so pictures that earlier releases accepted are still accepted.
            ['status', 'card', rgb, card, MIN_TEXT_CONTRAST],
            ['status', 'page', rgb, page, MIN_NON_TEXT_CONTRAST],
          ] as typeof checks;
        }),
      ];
      for (const [code, on, fg, bg, required] of checks) {
        const ratio = contrastRatio(fg, bg);
        if (ratio < required) add({ code, theme, on, ratio, required });
      }
    }
  }
  return [...worst.values()];
}

/** `accent` mixed toward `ink` until it reads as text (4.5:1) on `surface`. */
export function accentAsText(accent: Rgb, ink: Rgb, surface: Rgb): string {
  for (let step = 0; step <= 20; step += 1) {
    const candidate = blend(ink, accent, step / 20);
    if (contrastRatio(candidate, surface) >= MIN_TEXT_CONTRAST) return rgbToHex(candidate);
  }
  return rgbToHex(ink);
}
