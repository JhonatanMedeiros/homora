import {
  BLUR_PRESETS,
  BORDER_PRESETS,
  RADIUS_PRESETS,
  accentAsText,
  accentFor,
  backgroundStops,
  blend,
  gradientStops,
  hexToRgb,
  onAccent,
  relativeLuminance,
  rgbToHex,
  surfacesFor,
  type Appearance,
  type ThemeName,
} from '@homora/shared';

const imageUrl = (name: string) => `/api/appearance/background/${name}`;
export const wallpaperUrl = (asset: string) => imageUrl(`${asset}.webp`);

/** CSS custom properties consumed by the frontend appearance stylesheet. */
export type AppearanceTokens = {
  light: Record<string, string>;
  dark: Record<string, string>;
  shared: Record<string, string>;
};

/** The accent as text on the hardest card the background can put under it. */
function accentText(appearance: Appearance, theme: ThemeName) {
  const surfaces = surfacesFor(appearance, theme);
  // Darkest card under dark ink, lightest under light ink.
  const cards = backgroundStops(appearance, theme)
    .map((stop) => blend(hexToRgb(surfaces.card), hexToRgb(stop), appearance.cardOpacity / 100))
    .sort((a, b) => relativeLuminance(a) - relativeLuminance(b));
  const worstCard = theme === 'light' ? cards[0]! : cards.at(-1)!;
  return accentAsText(hexToRgb(accentFor(appearance, theme)), hexToRgb(surfaces.ink), worstCard);
}

function accentTokens(appearance: Appearance, theme: ThemeName): Record<string, string> {
  if (appearance.accent === 'ember')
    // The shipped accent stays; only its text variant follows surfaces it was not drawn for.
    return appearance.surface || appearance.customBackground
      ? { '--ap-accent-text': accentText(appearance, theme) }
      : {};
  const fill = hexToRgb(accentFor(appearance, theme));
  return {
    '--ap-primary': rgbToHex(fill),
    '--ap-primary-foreground': onAccent(fill),
    '--ap-ring': rgbToHex(fill),
    '--ap-accent-text': accentText(appearance, theme),
  };
}

function backgroundTokens(appearance: Appearance, theme: ThemeName): Record<string, string> {
  if (appearance.image) {
    const { name, dim } = appearance.image;
    const color = `color-mix(in srgb, ${surfacesFor(appearance, theme).background} ${dim}%, transparent)`;
    return {
      '--ap-page-background': `linear-gradient(${color}, ${color}), url("${imageUrl(name)}")`,
    };
  }
  const stops = gradientStops(appearance, theme);
  return stops ? { '--ap-page-background': `linear-gradient(160deg, ${stops.join(', ')})` } : {};
}

function surfaceTokens(appearance: Appearance, theme: ThemeName): Record<string, string> {
  const tokens: Record<string, string> = {};
  if (appearance.surface) {
    const { background, card } = surfacesFor(appearance, theme);
    tokens['--ap-background'] = background;
    tokens['--ap-card'] = card;
  }
  if (appearance.border) tokens['--ap-border'] = BORDER_PRESETS[appearance.border][theme];
  return tokens;
}

function sharedTokens(appearance: Appearance): Record<string, string> {
  const shared: Record<string, string> = {};
  if (appearance.image) {
    const [size, repeat] = {
      fill: ['100% 100%, cover', 'no-repeat, no-repeat'],
      fit: ['100% 100%, contain', 'no-repeat, no-repeat'],
      tile: ['100% 100%, auto', 'no-repeat, repeat'],
    }[appearance.image.position];
    shared['--ap-page-size'] = size!;
    shared['--ap-page-repeat'] = repeat!;
  }
  if (appearance.cardOpacity < 100)
    shared['--ap-card-opacity'] = String(appearance.cardOpacity / 100);
  if (appearance.blur)
    shared['--ap-card-blur'] = BLUR_PRESETS[appearance.blurStrength ?? 'default'];
  if (appearance.radius) shared['--ap-radius'] = RADIUS_PRESETS[appearance.radius];
  return shared;
}

/**
 * Converts the shared appearance setting into frontend CSS properties. Empty for the
 * default so the shipped look is untouched. Theme-specific values are selected by CSS.
 */
export function appearanceTokens(appearance: Appearance): AppearanceTokens {
  const themed = (theme: ThemeName) => ({
    ...accentTokens(appearance, theme),
    ...surfaceTokens(appearance, theme),
    ...backgroundTokens(appearance, theme),
  });
  return { light: themed('light'), dark: themed('dark'), shared: sharedTokens(appearance) };
}
