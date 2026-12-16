/** The two kinds of draft: a whole look, or only what a page changes. */
import {
  DEFAULT_THEME_SETTINGS,
  OVERRIDE_FIELDS,
  fieldValue,
  overrideField,
  pageSettings,
  parsePageOverrides,
  parseThemeSettings,
  themeSettingsById,
  type AppearanceStudio,
  type OverrideField,
  type PageOverrides,
  type ThemeSettings,
} from '@homora/shared';
import { patchSettings } from './studio-patch';

export type PageDraft = { themeId: string | null; overrides: PageOverrides };
export type Draft = ThemeSettings | PageDraft;

export const isPageDraft = (draft: Draft): draft is PageDraft => 'overrides' in draft;
export const pageTarget = (pageId: number) => `page:${pageId}`;
export const targetPageId = (target: string) =>
  target.startsWith('page:') ? Number(target.slice('page:'.length)) : null;

/** Fields in one order, so two equal drafts compare equal whatever was edited first. */
const ordered = ({ themeId, overrides }: PageDraft): PageDraft => ({
  themeId,
  overrides: Object.fromEntries(
    OVERRIDE_FIELDS.filter((field) => field in overrides).map((field) => [field, overrides[field]]),
  ) as PageOverrides,
});

export function savedDraft(view: AppearanceStudio, target: string): Draft {
  const pageId = targetPageId(target);
  if (pageId !== null) {
    const page = view.state.pages.find((item) => item.pageId === pageId);
    return ordered({
      themeId: page?.themeId ?? null,
      overrides: parsePageOverrides(page?.overrides ?? {}) ?? {},
    });
  }
  const settings =
    target === 'own' ? view.state.own : (themeSettingsById(view.state, target) ?? view.state.own);
  // The canonical form, whatever order the server sent.
  return parseThemeSettings(settings) ?? settings;
}

/** The whole look a draft stands for. */
export function settingsFor(view: AppearanceStudio | null, draft: Draft): ThemeSettings {
  if (!isPageDraft(draft)) return draft;
  return view ? pageSettings(view.state, draft) : DEFAULT_THEME_SETTINGS;
}

/** A control was changed. On a page, the fields it touches become the page's own. */
export function patchDraft(
  view: AppearanceStudio,
  draft: Draft,
  patch: Parameters<typeof patchSettings>[1],
): Draft {
  const next = patchSettings(settingsFor(view, draft), patch);
  if (!isPageDraft(draft)) return next;
  const overrides: Record<string, unknown> = { ...draft.overrides };
  for (const key of Object.keys(patch)) {
    const field = overrideField(key as keyof ThemeSettings);
    overrides[field] = fieldValue(next, field);
  }
  return ordered({ ...draft, overrides: overrides as PageOverrides });
}

/** Lets a field follow the base again. */
export function inheritField(draft: PageDraft, field: OverrideField): PageDraft {
  const overrides = { ...draft.overrides };
  delete overrides[field];
  return { ...draft, overrides };
}
