import { isOpenableUrl } from '@homora/device-contract';
import { BRAND_ICON_NAMES } from '@homora/icons';
import { LUCIDE_ICONS } from '@homora/icons/lucide';

export type IconSource =
  | { kind: 'lucide'; name: string }
  | { kind: 'brand'; name: string }
  | { kind: 'image'; url: string }
  | { kind: 'text'; text: string };

const brands: ReadonlySet<string> = new Set(BRAND_ICON_NAMES);

export const initial = (name: string) => (Array.from(name.trim())[0] ?? '?').toUpperCase();

/**
 * How to draw the icon of a card. An image is loaded only from the connected server: asking any
 * other address would tell a third party what this person runs.
 */
export function iconSource(icon: string, name: string, serverUrl: string): IconSource {
  const fallback: IconSource = { kind: 'text', text: initial(name) };
  if (!icon) return fallback;
  if (icon.startsWith('lucide:')) {
    const lucide = icon.slice('lucide:'.length);
    return Object.hasOwn(LUCIDE_ICONS, lucide) ? { kind: 'lucide', name: lucide } : fallback;
  }
  if (icon.startsWith('brand:')) {
    const brand = icon.slice('brand:'.length);
    return brands.has(brand) ? { kind: 'brand', name: brand } : fallback;
  }
  if (icon.includes('://'))
    return isOpenableUrl(icon) && new URL(icon).origin === new URL(serverUrl).origin
      ? { kind: 'image', url: icon }
      : fallback;
  return { kind: 'text', text: icon };
}
