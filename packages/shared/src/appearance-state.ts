/**
 * What is saved about the look of the installation and how a set of changes resolves. The Theme
 * Studio previews a draft with these functions and the server saves with the very same ones, so a
 * draft that previews as valid is accepted.
 */
import { contrastProblems, type ContrastProblem } from './appearance-contrast.js';
import { isRecordObject, type Appearance } from './appearance.js';
import { OFFICIAL_THEMES } from './appearance-catalog.js';
import {
  applyOperation,
  parseOperation,
  type AppearanceOperation,
  type AppearanceState,
  type OperationRefusal,
} from './appearance-operations.js';
import {
  appearanceOf,
  type AssetFacts,
  type AssetLookup,
  type ThemeSettings,
} from './appearance-theme.js';
import { applyOverrides, type PageAppearance, type PageLooks } from './appearance-page.js';

export * from './appearance-operations.js';

/** The most operations one save may carry. */
export const APPEARANCE_OPERATIONS_MAX = 50;

export type AppearanceStudio = {
  /** Changes with every save; a change based on an older one is refused. */
  revision: number;
  state: AppearanceState;
  /** The measured facts of every picture the state refers to. */
  assets: AssetFacts[];
  /** The themes that carry a stylesheet of their own. */
  themesWithCss: string[];
};

export type AppearanceChanges = { revision: number; operations: AppearanceOperation[] };

/**
 * Unreadable combinations, and where they are: a page, a theme, or (neither) the installation's
 * look.
 */
export type AppearanceIssue = {
  themeId: string | null;
  pageId?: number;
  problems: ContrastProblem[];
};

/** Parses an untrusted save request. */
export function parseAppearanceChanges(input: unknown): AppearanceChanges | null {
  if (!isRecordObject(input) || Object.keys(input).length !== 2) return null;
  const { revision, operations } = input;
  if (typeof revision !== 'number' || !Number.isSafeInteger(revision) || revision < 0) return null;
  if (!Array.isArray(operations) || operations.length === 0) return null;
  if (operations.length > APPEARANCE_OPERATIONS_MAX) return null;
  const parsed = operations.map((operation) => parseOperation(operation));
  return parsed.every((operation) => operation !== null) ? { revision, operations: parsed } : null;
}

/** All the operations or none: the first one that cannot be done refuses the whole set. */
export function applyOperations(
  state: AppearanceState,
  operations: readonly AppearanceOperation[],
): AppearanceState | OperationRefusal {
  let next = state;
  for (const operation of operations) {
    const result = applyOperation(next, operation);
    if (typeof result === 'string') return result;
    next = result;
  }
  return next;
}

export const themeSettingsById = (
  state: AppearanceState,
  id: string | null,
): ThemeSettings | undefined =>
  id === null
    ? undefined
    : (
        OFFICIAL_THEMES.find((theme) => theme.id === id) ??
        state.themes.find((theme) => theme.id === id)
      )?.settings;

/** The settings in use: the chosen theme, or the own look. */
export const activeSettings = (state: AppearanceState): ThemeSettings =>
  themeSettingsById(state, state.activeThemeId) ?? state.own;

/** The look a screen shows for a state. */
export const resolveAppearance = (state: AppearanceState, assets: AssetLookup): Appearance =>
  appearanceOf(activeSettings(state), assets);

/** What a page shows: its theme or the installation default, then its own changes. */
export const pageSettings = (
  state: AppearanceState,
  page: Pick<PageAppearance, 'themeId' | 'overrides'>,
): ThemeSettings =>
  applyOverrides(themeSettingsById(state, page.themeId) ?? activeSettings(state), page.overrides);

/**
 * The looks of the pages that differ from the installation. A page whose combination would be hard
 * to read, for instance after its base was changed by an older editor, is left out and follows the
 * installation instead.
 */
export function pageLooks(state: AppearanceState, assets: AssetLookup): PageLooks {
  const installation = JSON.stringify(resolveAppearance(state, assets));
  const looks: PageLooks = {};
  for (const page of state.pages) {
    const look = appearanceOf(pageSettings(state, page), assets);
    if (JSON.stringify(look) !== installation && contrastProblems(look).length === 0)
      looks[page.pageId] = look;
  }
  return looks;
}

/** The pictures a state refers to. */
export const referencedAssets = (state: AppearanceState): string[] => [
  ...new Set(
    [
      state.own,
      ...state.themes.map((theme) => theme.settings),
      ...state.pages.map((page) => page.overrides),
    ].flatMap((settings) => (settings.wallpaper ? [settings.wallpaper.asset] : [])),
  ),
];

/**
 * What a change would leave unreadable. Only what the change touches is checked, so a look saved
 * by an older release is never blocked until it is edited.
 */
export function stateProblems(
  before: AppearanceState,
  after: AppearanceState,
  assets: AssetLookup,
): AppearanceIssue[] {
  const issues: AppearanceIssue[] = [];
  const check = (
    where: Omit<AppearanceIssue, 'problems'>,
    appearance: Appearance,
    previous?: Appearance,
  ) => {
    if (previous && JSON.stringify(appearance) === JSON.stringify(previous)) return;
    const problems = contrastProblems(appearance);
    if (problems.length > 0) issues.push({ ...where, problems });
  };
  check({ themeId: null }, resolveAppearance(after, assets), resolveAppearance(before, assets));
  for (const theme of after.themes) {
    const previous = themeSettingsById(before, theme.id);
    check(
      { themeId: theme.id },
      appearanceOf(theme.settings, assets),
      previous && appearanceOf(previous, assets),
    );
  }
  for (const page of after.pages) {
    const previous = before.pages.find((current) => current.pageId === page.pageId);
    check(
      { themeId: null, pageId: page.pageId },
      appearanceOf(pageSettings(after, page), assets),
      // A page that had no look of its own showed the installation's.
      appearanceOf(pageSettings(before, previous ?? { themeId: null, overrides: {} }), assets),
    );
  }
  return issues;
}

/** What a screen needs besides the look itself; absent while nothing was personalized. */
export type Personalization = {
  /** The theme in use. Only local themes have a stored name; official ones are translated. */
  activeTheme?: { id: string; name?: string };
  /** The looks of the pages that differ, by page id. */
  pages?: PageLooks;
};
