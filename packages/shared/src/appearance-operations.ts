/** The changes a save can make, how untrusted ones are read and what each does to the state. */
import { customCssProblem } from './custom-css.js';
import { isRecordObject } from './appearance.js';
import {
  THEMES_MAX,
  isOfficialThemeId,
  isThemeId,
  parseThemeName,
  sameThemeName,
  type Theme,
} from './appearance-catalog.js';
import { parseThemeSettings, type ThemeSettings } from './appearance-theme.js';
import {
  isInherited,
  isPageId,
  parsePageOverrides,
  type PageAppearance,
  type PageOverrides,
} from './appearance-page.js';
import { parseWallpaperPlan, type WallpaperPlan } from './appearance-wallpaper-plan.js';
import { parseLibrary, type LibraryEntry } from './appearance-wallpaper-library.js';

export type AppearanceState = {
  /** The installation's own look, used while no theme is chosen. */
  own: ThemeSettings;
  /** The chosen theme, official or local; null means the own look. */
  activeThemeId: string | null;
  /** The themes created or imported here. */
  themes: Theme[];
  /** Only the pages that do not simply follow the installation. */
  pages: PageAppearance[];
  /** The wallpaper schedule of the installation. */
  plan: WallpaperPlan | null;
  /** The pictures kept for reuse, in the chosen order. */
  library: LibraryEntry[];
};

export type AppearanceOperation =
  | { type: 'set-own'; settings: ThemeSettings }
  | { type: 'set-active'; themeId: string | null }
  | {
      type: 'create-theme';
      id: string;
      name: string;
      settings: ThemeSettings;
      /** Keep the stylesheet of this theme with the copy. */
      cssFrom?: string;
      /** The stylesheet of an imported theme; stored, never applied. */
      css?: string;
    }
  | { type: 'update-theme'; id: string; name: string; settings: ThemeSettings }
  | { type: 'delete-theme'; id: string; replacement: string | null }
  /** Without a theme and without overrides, the page follows the installation again. */
  | { type: 'set-page'; pageId: number; themeId: string | null; overrides: PageOverrides }
  /** The schedule of the installation, or of one page; null removes it. */
  | { type: 'set-wallpaper-plan'; pageId: number | null; plan: WallpaperPlan | null }
  /** The whole library in its new order; a picture left out is deleted. */
  | { type: 'set-library'; entries: LibraryEntry[] };

export type OperationRefusal = 'theme-missing' | 'theme-name' | 'theme-limit' | 'page-missing';

type Parser = (input: Record<string, unknown>) => AppearanceOperation | null;

const onlyKeys = (input: Record<string, unknown>, keys: string[], optional: string[] = []) =>
  keys.every((key) => key in input) &&
  Object.keys(input).every((key) => keys.includes(key) || optional.includes(key));

const themeReference = (value: unknown): value is string =>
  isThemeId(value) || (typeof value === 'string' && isOfficialThemeId(value));

const themeFields = (input: Record<string, unknown>) => {
  const name = parseThemeName(input.name);
  const settings = parseThemeSettings(input.settings);
  return isThemeId(input.id) && name && settings ? { id: input.id, name, settings } : null;
};

const PARSERS: Record<AppearanceOperation['type'], Parser> = {
  'set-own': (input) => {
    const settings = parseThemeSettings(input.settings);
    return settings && onlyKeys(input, ['type', 'settings']) ? { type: 'set-own', settings } : null;
  },
  'set-active': (input) => {
    const { themeId } = input;
    if (!onlyKeys(input, ['type', 'themeId'])) return null;
    return themeId === null || themeReference(themeId) ? { type: 'set-active', themeId } : null;
  },
  'create-theme': (input) => {
    const fields = themeFields(input);
    const { cssFrom, css } = input;
    if (!fields || !onlyKeys(input, ['type', 'id', 'name', 'settings'], ['cssFrom', 'css']))
      return null;
    if (cssFrom !== undefined && !isThemeId(cssFrom)) return null;
    if (css !== undefined && (typeof css !== 'string' || customCssProblem(css))) return null;
    return {
      type: 'create-theme',
      ...fields,
      ...(cssFrom === undefined ? {} : { cssFrom }),
      ...(css === undefined ? {} : { css }),
    };
  },
  'update-theme': (input) => {
    const fields = themeFields(input);
    return fields && onlyKeys(input, ['type', 'id', 'name', 'settings'])
      ? { type: 'update-theme', ...fields }
      : null;
  },
  'delete-theme': (input) => {
    const { id, replacement } = input;
    if (!onlyKeys(input, ['type', 'id', 'replacement']) || !isThemeId(id)) return null;
    if (replacement !== null && (!themeReference(replacement) || replacement === id)) return null;
    return { type: 'delete-theme', id, replacement };
  },
  'set-page': (input) => {
    const { pageId, themeId } = input;
    const overrides = parsePageOverrides(input.overrides);
    if (!overrides || !onlyKeys(input, ['type', 'pageId', 'themeId', 'overrides'])) return null;
    if (!isPageId(pageId) || (themeId !== null && !themeReference(themeId))) return null;
    return { type: 'set-page', pageId, themeId, overrides };
  },
  'set-wallpaper-plan': (input) => {
    const { pageId } = input;
    if (!onlyKeys(input, ['type', 'pageId', 'plan'])) return null;
    if (pageId !== null && !isPageId(pageId)) return null;
    const plan = input.plan === null ? null : parseWallpaperPlan(input.plan);
    return input.plan !== null && !plan ? null : { type: 'set-wallpaper-plan', pageId, plan };
  },
  'set-library': (input) => {
    const entries = parseLibrary(input.entries);
    return entries && onlyKeys(input, ['type', 'entries'])
      ? { type: 'set-library', entries }
      : null;
  },
};

export function parseOperation(input: unknown): AppearanceOperation | null {
  if (!isRecordObject(input)) return null;
  const { type } = input;
  if (typeof type !== 'string' || !Object.hasOwn(PARSERS, type)) return null;
  return PARSERS[type as AppearanceOperation['type']](input);
}

export const themeExists = (state: AppearanceState, id: string) =>
  isOfficialThemeId(id) || state.themes.some((theme) => theme.id === id);

const nameTaken = (state: AppearanceState, name: string, exceptId: string) =>
  state.themes.some((theme) => theme.id !== exceptId && sameThemeName(theme.name, name));

type Applied = AppearanceState | OperationRefusal;

/** What one operation does, or why it cannot be done to this state. */
export function applyOperation(state: AppearanceState, operation: AppearanceOperation): Applied {
  switch (operation.type) {
    case 'set-own':
      return { ...state, own: operation.settings };
    case 'set-active':
      if (operation.themeId !== null && !themeExists(state, operation.themeId))
        return 'theme-missing';
      return { ...state, activeThemeId: operation.themeId };
    case 'create-theme':
    case 'update-theme': {
      const { id, name, settings } = operation;
      const exists = state.themes.some((theme) => theme.id === id);
      if (exists === (operation.type === 'create-theme')) return 'theme-missing';
      if (nameTaken(state, name, id)) return 'theme-name';
      if (!exists && state.themes.length >= THEMES_MAX) return 'theme-limit';
      const theme = { id, name, settings };
      return {
        ...state,
        themes: exists
          ? state.themes.map((current) => (current.id === id ? theme : current))
          : [...state.themes, theme],
      };
    }
    case 'delete-theme': {
      if (!state.themes.some((theme) => theme.id === operation.id)) return 'theme-missing';
      const themes = state.themes.filter((theme) => theme.id !== operation.id);
      const next = { ...state, themes };
      const { replacement } = operation;
      if (replacement !== null && !themeExists(next, replacement)) return 'theme-missing';
      return {
        ...next,
        activeThemeId: state.activeThemeId === operation.id ? replacement : state.activeThemeId,
        // Pages that used it take the replacement; with none, they follow the installation.
        pages: state.pages
          .map((page) => (page.themeId === operation.id ? { ...page, themeId: replacement } : page))
          .filter((page) => !isInherited(page)),
      };
    }
    case 'set-page': {
      const { pageId, themeId, overrides } = operation;
      if (themeId !== null && !themeExists(state, themeId)) return 'theme-missing';
      const plan = state.pages.find((current) => current.pageId === pageId)?.plan;
      return withPage(state, { pageId, themeId, overrides, ...(plan ? { plan } : {}) });
    }
    case 'set-wallpaper-plan': {
      const { pageId, plan } = operation;
      if (pageId === null) return { ...state, plan };
      const current = state.pages.find((page) => page.pageId === pageId);
      const { themeId = null, overrides = {} } = current ?? {};
      return withPage(state, { pageId, themeId, overrides, ...(plan ? { plan } : {}) });
    }
    case 'set-library':
      return { ...state, library: operation.entries };
  }
}

/** The state with one page changed; a page that changes nothing is not kept. */
function withPage(state: AppearanceState, page: PageAppearance): AppearanceState {
  const others = state.pages.filter((current) => current.pageId !== page.pageId);
  return { ...state, pages: isInherited(page) ? others : [...others, page] };
}
