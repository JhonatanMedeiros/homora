/**
 * Runs the wallpaper schedule of the screen: which picture to paint now, loading it and the next
 * one before they are needed, and coming back when the schedule may have moved. Nothing about the
 * schedule is remembered, so it is right again after a reload, sleep or a change of the clock.
 */
import {
  appearanceOf,
  contrastProblems,
  decideWallpaper,
  nextWallpaperChange,
  scheduleFor,
  settingsOf,
  type Appearance,
  type WallpaperChoice,
  type WallpaperSchedules,
} from '@homora/shared';
import { wallpaperUrl } from './appearance-tokens';

/** Only the picture about to be shown is loaded ahead of time. */
const PRELOAD_AHEAD_MS = 10 * 60_000;

const loaded = new Set<string>();
const failed = new Set<string>();
const loading = new Set<string>();
let repaint = () => {};
let timer: ReturnType<typeof setTimeout> | undefined;
/** The last scheduled picture that reached this page, kept while the next one loads. */
let shown: { pageId: number | null; choice: WallpaperChoice } | null = null;

function load(asset: string) {
  if (loaded.has(asset) || failed.has(asset) || loading.has(asset)) return;
  loading.add(asset);
  const image = new Image();
  const done = (into: Set<string>) => () => {
    loading.delete(asset);
    into.add(asset);
    repaint();
  };
  image.addEventListener('load', done(loaded), { once: true });
  image.addEventListener('error', done(failed), { once: true });
  image.src = wallpaperUrl(asset);
}

export const browserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** What the schedule is judged with: the same here and in the editor that explains it. */
export function scheduleContext(
  look: Appearance,
  schedules: WallpaperSchedules,
  widgetId: number | undefined,
) {
  const lookup = (id: string) => schedules.assets.find((asset) => asset.id === id);
  const withChoice = (choice: WallpaperChoice) =>
    appearanceOf({ ...settingsOf(look), wallpaper: choice }, lookup);
  return {
    withChoice,
    context: {
      now: Date.now(),
      browserTimeZone: browserTimeZone(),
      weather: widgetId === undefined ? null : schedules.weather?.[widgetId],
      usable: (choice: WallpaperChoice) =>
        !failed.has(choice.asset) &&
        lookup(choice.asset) !== undefined &&
        contrastProblems(withChoice(choice)).length === 0,
    },
  };
}

function wake() {
  clearTimeout(timer);
  if (document.visibilityState === 'hidden') return;
  // Just past the next minute, the finest step a schedule has.
  timer = setTimeout(repaint, 60_000 - (Date.now() % 60_000) + 50);
}

/**
 * `look` as the schedule of `pageId` shows it right now. `onChange` is called when that may no
 * longer be true.
 */
export function scheduledLook(
  look: Appearance,
  schedules: WallpaperSchedules | undefined,
  pageId: number | null,
  onChange: () => void,
): Appearance {
  repaint = onChange;
  clearTimeout(timer);
  const plan = scheduleFor(schedules, pageId);
  if (!schedules || !plan) {
    shown = null;
    return look;
  }
  const { context, withChoice } = scheduleContext(look, schedules, plan.weatherWidgetId);
  const { wallpaper } = decideWallpaper(plan, context);
  wake();
  const next = nextWallpaperChange(plan, context, PRELOAD_AHEAD_MS)?.decision.wallpaper;
  if (next) load(next.asset);
  if (!wallpaper) {
    shown = null;
    return look;
  }
  load(wallpaper.asset);
  if (loaded.has(wallpaper.asset)) shown = { pageId, choice: wallpaper };
  // Until it arrives the screen keeps what it had; a failure chooses again.
  return shown?.pageId === pageId && context.usable(shown.choice) ? withChoice(shown.choice) : look;
}

/** A sleeping or hidden screen catches up at once, and pictures that failed get another chance. */
function resume() {
  if (document.visibilityState === 'hidden') {
    clearTimeout(timer);
    return;
  }
  failed.clear();
  repaint();
}
document.addEventListener('visibilitychange', resume);
window.addEventListener('online', resume);

/** Test helper. */
export function resetWallpaperRuntime() {
  clearTimeout(timer);
  loaded.clear();
  failed.clear();
  loading.clear();
  shown = null;
  repaint = () => {};
}
