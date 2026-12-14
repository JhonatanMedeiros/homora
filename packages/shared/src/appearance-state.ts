/**
 * What is saved about the look of the installation and the changes that can be made to it. The
 * Theme Studio previews a draft with these functions and the server saves with the very same
 * ones, so a draft that previews as valid is accepted.
 */
import { contrastProblems, type ContrastProblem } from './appearance-contrast.js';
import { isRecordObject, type Appearance } from './appearance.js';
import {
  appearanceOf,
  parseThemeSettings,
  type AssetFacts,
  type AssetLookup,
  type ThemeSettings,
} from './appearance-theme.js';

export type AppearanceState = {
  /** The look of the installation when no page or theme says otherwise. */
  own: ThemeSettings;
};

export type AppearanceOperation = { type: 'set-own'; settings: ThemeSettings };

/** The most operations one save may carry. */
export const APPEARANCE_OPERATIONS_MAX = 50;

export type AppearanceStudio = {
  /** Changes with every save; a change based on an older one is refused. */
  revision: number;
  state: AppearanceState;
  /** The measured facts of every picture the state refers to. */
  assets: AssetFacts[];
};

export type AppearanceChanges = { revision: number; operations: AppearanceOperation[] };

/** Unreadable combinations, and where they are. */
export type AppearanceIssue = { target: 'default'; problems: ContrastProblem[] };

function parseOperation(input: unknown): AppearanceOperation | null {
  if (!isRecordObject(input) || input.type !== 'set-own' || Object.keys(input).length !== 2)
    return null;
  const settings = parseThemeSettings(input.settings);
  return settings ? { type: 'set-own', settings } : null;
}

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

export function applyOperations(
  state: AppearanceState,
  operations: readonly AppearanceOperation[],
): AppearanceState {
  const next = { ...state };
  for (const operation of operations) next.own = operation.settings;
  return next;
}

/** The look a screen shows for a state. */
export const resolveAppearance = (state: AppearanceState, assets: AssetLookup): Appearance =>
  appearanceOf(state.own, assets);

/** The pictures a state refers to. */
export const referencedAssets = (state: AppearanceState): string[] =>
  state.own.wallpaper ? [state.own.wallpaper.asset] : [];

/**
 * What a change would leave unreadable. Only what the change touches is checked, so a look saved
 * by an older release is never blocked until it is edited.
 */
export function stateProblems(
  before: AppearanceState,
  after: AppearanceState,
  assets: AssetLookup,
): AppearanceIssue[] {
  const next = resolveAppearance(after, assets);
  if (JSON.stringify(next) === JSON.stringify(resolveAppearance(before, assets))) return [];
  const problems = contrastProblems(next);
  return problems.length > 0 ? [{ target: 'default', problems }] : [];
}
