import { OFFICIAL_THEMES, type AppearanceStudio, type ThemeSettings } from '@homora/shared';
import { OWN, themeLabel } from '../studio/index';

export type CatalogEntry = {
  /** `own` for the installation's own look. */
  id: string;
  kind: 'own' | 'official' | 'local';
  name: string;
  settings: ThemeSettings;
};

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
