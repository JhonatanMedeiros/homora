import { getLocale } from '@/i18n';
import { playgroundEn, type PlaygroundMessageKey } from './messages.en';
import { playgroundPtBR } from './messages.pt-br';

export type { PlaygroundMessageKey };

/** Localized Playground copy (English and Brazilian Portuguese) with `{param}` interpolation. */
export function pt(key: PlaygroundMessageKey, params?: Record<string, string | number>): string {
  const catalog = getLocale() === 'pt-BR' ? playgroundPtBR : playgroundEn;
  let text: string = catalog[key] ?? playgroundEn[key];
  if (params) {
    for (const [name, value] of Object.entries(params)) {
      text = text.replace(`{${name}}`, String(value));
    }
  }
  return text;
}
