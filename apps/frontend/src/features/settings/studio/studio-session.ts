/** What an editing session holds: the saved state, which look is being edited and the draft. */
import {
  DEFAULT_IMAGE_DIM,
  IMAGE_DIM_MAX,
  IMAGE_DIM_STEP,
  appearanceOf,
  contrastProblems,
  isOfficialThemeId,
  themeSettingsById,
  type AppearanceStudio,
  type AssetFacts,
  type ThemeSettings,
} from '@homora/shared';
import { patchDraft, savedDraft, settingsFor, targetPageId, type Draft } from './studio-draft';
import { record, startHistory, type History } from './studio-history';

/**
 * The draft edits the installation's own look, the theme with this id, or (`page:<id>`) what a
 * page changes.
 */
export const OWN = 'own';

export type Session = {
  view: AppearanceStudio;
  target: string;
  history: History<Draft>;
  assets: AssetFacts[];
};

/** The look in use on every screen: a theme, or the own look. */
export const inUse = (view: AppearanceStudio) => view.state.activeThemeId ?? OWN;

/** `target`, or what is in use when that theme no longer exists. */
const existing = (view: AppearanceStudio, target: string) =>
  target === OWN || targetPageId(target) !== null || themeSettingsById(view.state, target)
    ? target
    : inUse(view);

export const lookupIn = (assets: AssetFacts[]) => (id: string) =>
  assets.find((asset) => asset.id === id);

export const isOfficialTarget = (target: string) => isOfficialThemeId(target);

/**
 * The session after the saved state was read or written. The draft and its history are kept while
 * the same look stays open, unless `restart` asks for the saved one.
 */
export function nextSession(
  current: Session | null,
  view: AppearanceStudio,
  { target, restart = false }: { target?: string; restart?: boolean } = {},
): Session {
  const wanted = existing(view, target ?? current?.target ?? inUse(view));
  const kept = current && !restart && current.target === wanted ? current.history : null;
  return {
    view,
    target: wanted,
    history: kept ?? startHistory(savedDraft(view, wanted)),
    assets: [...(current?.assets ?? []), ...view.assets],
  };
}

/** A picture dims until text stays readable over it, as an upload from Settings does. */
function readableDim(settings: ThemeSettings, assets: AssetFacts[]) {
  if (!settings.wallpaper) return settings.wallpaper;
  const wallpaper = { ...settings.wallpaper };
  const next = { ...settings, wallpaper };
  const problems = () => contrastProblems(appearanceOf(next, lookupIn(assets)));
  while (wallpaper.dim < IMAGE_DIM_MAX && problems().length > 0) wallpaper.dim += IMAGE_DIM_STEP;
  return wallpaper;
}

/** The session with an uploaded picture as the draft's wallpaper. */
export function withWallpaper(session: Session, asset: AssetFacts): Session {
  const assets = [...session.assets, asset];
  const settings = settingsFor(session.view, session.history.present);
  const chosen = {
    asset: asset.id,
    position: settings.wallpaper?.position ?? ('fill' as const),
    dim: settings.wallpaper?.dim ?? DEFAULT_IMAGE_DIM,
  };
  const wallpaper = readableDim({ ...settings, wallpaper: chosen }, assets);
  const next = patchDraft(session.view, session.history.present, { wallpaper });
  return { ...session, assets, history: record(session.history, next) };
}
