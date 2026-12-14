/** What the wallpaper editor holds before saving, and the changes that save it. */
import {
  contrastProblems,
  appearanceOf,
  planChoices,
  settingsOf,
  DEFAULT_IMAGE_DIM,
  IMAGE_DIM_MAX,
  IMAGE_DIM_STEP,
  type Appearance,
  type AppearanceOperation,
  type AppearanceStudio,
  type AssetFacts,
  type LibraryEntry,
  type WallpaperChoice,
  type WallpaperPlan,
  type WallpaperRule,
} from '@homora/shared';

/** The installation, or one page by id. */
export type Scope = 'installation' | number;

export type WallpaperDraft = {
  library: LibraryEntry[];
  /** Only the scopes that have a schedule, by `String(scope)`. */
  plans: Record<string, WallpaperPlan>;
};

export function draftOf(view: AppearanceStudio): WallpaperDraft {
  const plans: Record<string, WallpaperPlan> = {};
  if (view.state.plan) plans.installation = view.state.plan;
  for (const page of view.state.pages) if (page.plan) plans[page.pageId] = page.plan;
  return { library: view.state.library, plans };
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function operationsOf(saved: WallpaperDraft, draft: WallpaperDraft) {
  const operations: AppearanceOperation[] = [];
  if (!same(saved.library, draft.library))
    operations.push({ type: 'set-library', entries: draft.library });
  for (const key of new Set([...Object.keys(saved.plans), ...Object.keys(draft.plans)])) {
    if (same(saved.plans[key], draft.plans[key])) continue;
    const pageId = key === 'installation' ? null : Number(key);
    operations.push({ type: 'set-wallpaper-plan', pageId, plan: draft.plans[key] ?? null });
  }
  return operations;
}

/** Where a picture is shown, so that it is not deleted from under anything. */
export type Use =
  | { kind: 'look' }
  | { kind: 'theme'; name: string }
  | { kind: 'page'; pageId: number }
  | { kind: 'schedule'; scope: Scope };

export function usesOf(id: string, view: AppearanceStudio, draft: WallpaperDraft): Use[] {
  const { own, themes, pages } = view.state;
  return [
    ...(own.wallpaper?.asset === id ? [{ kind: 'look' as const }] : []),
    ...themes.flatMap((theme) =>
      theme.settings.wallpaper?.asset === id ? [{ kind: 'theme' as const, name: theme.name }] : [],
    ),
    ...pages.flatMap((page) =>
      page.overrides.wallpaper?.asset === id
        ? [{ kind: 'page' as const, pageId: page.pageId }]
        : [],
    ),
    ...Object.entries(draft.plans).flatMap(([key, plan]) =>
      planChoices(plan).some((choice) => choice.asset === id)
        ? [{ kind: 'schedule' as const, scope: key === 'installation' ? key : Number(key) }]
        : [],
    ),
  ] as Use[];
}

/** Whether text over this picture would be hard to read, which the server refuses to save. */
export function unreadableChoice(
  choice: WallpaperChoice,
  look: Appearance,
  assets: readonly AssetFacts[],
) {
  const lookup = (id: string) => assets.find((facts) => facts.id === id);
  const shown = appearanceOf({ ...settingsOf(look), wallpaper: choice }, lookup);
  return contrastProblems(shown).length > 0;
}

/** A picture over a look, faded just enough to keep text readable when that is possible. */
export function readableChoice(
  asset: string,
  look: Appearance,
  assets: readonly AssetFacts[],
): WallpaperChoice {
  const choice = (dim: number): WallpaperChoice => ({ asset, position: 'fill', dim });
  let dim = DEFAULT_IMAGE_DIM;
  while (dim < IMAGE_DIM_MAX && unreadableChoice(choice(dim), look, assets)) dim += IMAGE_DIM_STEP;
  return choice(dim);
}

export const newRule = (choice: WallpaperChoice): WallpaperRule => ({
  when: { type: 'daylight', phase: 'night' },
  wallpapers: [choice],
});

export const newPlan = (choice: WallpaperChoice): WallpaperPlan => ({
  rules: [newRule(choice)],
  fallback: null,
  timeZone: 'browser',
  hemisphere: 'north',
  dayStart: '07:00',
  dayEnd: '19:00',
});

/** The list with the item at `index` moved one step. */
export function moved<T>(items: readonly T[], index: number, step: -1 | 1): T[] {
  const next = [...items];
  const [item] = next.splice(index, 1);
  next.splice(index + step, 0, item!);
  return next;
}
