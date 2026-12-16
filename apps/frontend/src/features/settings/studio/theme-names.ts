import { t, type MessageKey } from '@/i18n';
import { OWN } from './studio-session';

const OFFICIAL_NAMES: Record<string, MessageKey> = {
  'official:lamplight': 'themes.official.lamplight',
  'official:harbor': 'themes.official.harbor',
  'official:meadow': 'themes.official.meadow',
  'official:orchid': 'themes.official.orchid',
  'official:contrast': 'themes.official.contrast',
};

export function themeLabel(id: string, localName?: string) {
  if (id === OWN) return t('themes.own');
  const key = OFFICIAL_NAMES[id];
  return key ? t(key) : (localName ?? id);
}

/** 32 hex digits. `randomUUID` is not there on a plain-HTTP page; `getRandomValues` is. */
export const newThemeId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
