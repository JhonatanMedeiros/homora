/** What an editing session holds: the saved state, which look is being edited and the draft. */
import {
  DEFAULT_IMAGE_DIM,
  IMAGE_DIM_MAX,
  IMAGE_DIM_STEP,
  appearanceOf,
  contrastProblems,
  isOfficialThemeId,
  parseThemeSettings,
  themeSettingsById,
  type AppearanceStudio,
  type AssetFacts,
  type ThemeSettings,
} from '@homora/shared';
import { record, startHistory, type History } from './studio-history';

/** The draft edits the installation's own look, or the theme with this id. */
export const OWN = 'own';

export type Session = {
  view: AppearanceStudio;
  target: string;
  history: History<ThemeSettings>;
  assets: AssetFacts[];
};

/** Both sides of a comparison in the same canonical form, whatever order the server sent. */
const canonical = (settings: ThemeSettings) => parseThemeSettings(settings) ?? settings;

/** The look in use on every screen: a theme, or the own look. */
export const inUse = (view: AppearanceStudio) => view.state.activeThemeId ?? OWN;

/** `target`, or what is in use when that theme no longer exists. */
const existing = (view: AppearanceStudio, target: string) =>
  target === OWN || themeSettingsById(view.state, target) ? target : inUse(view);

export const savedSettings = (view: AppearanceStudio, target: string): ThemeSettings =>
  canonical(
    target === OWN ? view.state.own : (themeSettingsById(view.state, target) ?? view.state.own),
  );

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
    history: kept ?? startHistory(savedSettings(view, wanted)),
    assets: [...(current?.assets ?? []), ...view.assets],
  };
}

/** A picture dims until text stays readable over it, as an upload from Settings does. */
function readableDim(settings: ThemeSettings, assets: AssetFacts[]) {
  if (!settings.wallpaper) return settings;
  const wallpaper = { ...settings.wallpaper };
  const next = { ...settings, wallpaper };
  const problems = () => contrastProblems(appearanceOf(next, lookupIn(assets)));
  while (wallpaper.dim < IMAGE_DIM_MAX && problems().length > 0) wallpaper.dim += IMAGE_DIM_STEP;
  return next;
}

/** The session with an uploaded picture as the draft's wallpaper. */
export function withWallpaper(session: Session, asset: AssetFacts): Session {
  const assets = [...session.assets, asset];
  const { present } = session.history;
  const wallpaper = {
    asset: asset.id,
    position: present.wallpaper?.position ?? ('fill' as const),
    dim: present.wallpaper?.dim ?? DEFAULT_IMAGE_DIM,
  };
  return {
    ...session,
    assets,
    history: record(session.history, readableDim({ ...present, wallpaper }, assets)),
  };
}
