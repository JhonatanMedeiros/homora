import { OFFICIAL_THEMES, type AppearanceStudio, type ThemeSettings } from '@homora/shared';
import { t, type MessageKey } from '@/i18n';
import { OWN } from '../studio/studio-session';

export type CatalogEntry = {
  /** `own` for the installation's own look. */
  id: string;
  kind: 'own' | 'official' | 'local';
  name: string;
  settings: ThemeSettings;
};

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

/** Everything that can be applied: the own look, the official themes and the local ones. */
export function catalogEntries({ state }: AppearanceStudio): CatalogEntry[] {
  return [
    { id: OWN, kind: 'own', name: themeLabel(OWN), settings: state.own },
    ...OFFICIAL_THEMES.map(({ id, settings }) => ({
      id,
      settings,
      kind: 'official' as const,
      name: themeLabel(id),
    })),
    ...state.themes.map(({ id, name, settings }) => ({
      id,
      name,
      settings,
      kind: 'local' as const,
    })),
  ];
}

/** 32 hex digits. `randomUUID` is not there on a plain-HTTP page; `getRandomValues` is. */
export const newThemeId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
