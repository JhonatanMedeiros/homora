import { type Appearance } from '@homora/shared';
import { appearanceTokens } from './appearance-tokens.js';

export const sameAppearance = (a: Appearance, b: Appearance) =>
  JSON.stringify(a) === JSON.stringify(b);

const PREFIX = '--ap-';
const THEMED = [
  'primary',
  'primary-foreground',
  'ring',
  'accent-text',
  'background',
  'card',
  'border',
  'page-background',
];
const SHARED = ['card-opacity', 'card-blur', 'page-size', 'page-repeat', 'radius'];
const KNOWN = [
  ...THEMED.flatMap((name) => [`${PREFIX}${name}-light`, `${PREFIX}${name}-dark`]),
  ...SHARED.map((name) => `${PREFIX}${name}`),
];

/**
 * Writes an appearance onto an element as CSS custom properties. The stylesheet falls back to
 * the shipped Lamplight tokens whenever one is missing, so the default appearance sets nothing.
 * Uses the style object (not a style element) so it also works under a strict style CSP.
 *
 * On any element but the root (a preview box), what the appearance does not set is reset, so
 * the box does not inherit the look saved for the page around it.
 */
export function applyAppearance(
  appearance: Appearance,
  target: HTMLElement = document.documentElement,
) {
  const isRoot = target === document.documentElement;
  const values = new Map<string, string>(KNOWN.map((name) => [name, isRoot ? '' : 'initial']));
  const tokens = appearanceTokens(appearance);
  for (const theme of ['light', 'dark'] as const)
    for (const [name, value] of Object.entries(tokens[theme]))
      values.set(`${name}-${theme}`, value);
  for (const [name, value] of Object.entries(tokens.shared)) values.set(name, value);
  for (const [name, value] of values)
    if (value) target.style.setProperty(name, value);
    else target.style.removeProperty(name);
  if (tokens.light['--ap-page-background']) target.dataset.appearanceBackground = 'true';
  else delete target.dataset.appearanceBackground;
  if (appearance.spacing) target.dataset.appearanceSpacing = appearance.spacing;
  else delete target.dataset.appearanceSpacing;
}
