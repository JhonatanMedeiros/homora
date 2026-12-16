import type { TvProfile, TvEntry, ScreenId } from '../profiles/index';
import type { TvView } from '../profiles/index';

export type SkipReason =
  | 'page-missing'
  | 'page-hidden'
  | 'no-services'
  | 'no-incidents'
  | 'no-infrastructure'
  | 'unavailable';

export type Slide = {
  id: string;
  seconds: number;
  target: { screen: ScreenId } | { page: { id: number; name: string } };
};

export type Skipped = { entry: TvEntry; reason: SkipReason };

export type SlideContext = {
  view: TvView;
  /** Pages that exist, whatever the profile allows. */
  pageIds: number[];
  /** A linked host can be drawn. */
  hasHosts: boolean;
};

function skipReason(entry: TvEntry, context: SlideContext): SkipReason | null {
  const { view } = context;
  if (entry.kind === 'page') {
    if (!context.pageIds.includes(entry.page.id)) return 'page-missing';
    return view.pages.some((page) => page.id === entry.page.id) ? null : 'page-hidden';
  }
  switch (entry.screen) {
    case 'services':
      return view.monitors.some((monitor) => monitor.kind === 'service') ? null : 'no-services';
    case 'incidents':
      if (view.incidents === null) return 'unavailable';
      return view.incidents.length > 0 ? null : 'no-incidents';
    case 'infrastructure':
    case 'map':
      return context.hasHosts ? null : 'no-infrastructure';
    case 'maintenance':
      return view.maintenance === null ? 'unavailable' : null;
    default:
      return null;
  }
}

/** The screens to present, and why the others are left out. */
export function resolveSlides(profile: TvProfile, context: SlideContext) {
  const slides: Slide[] = [];
  const skipped: Skipped[] = [];
  for (const entry of profile.playlist) {
    if (!entry.enabled) continue;
    const reason = skipReason(entry, context);
    if (reason) {
      skipped.push({ entry, reason });
      continue;
    }
    slides.push({
      id: entry.id,
      seconds: entry.seconds ?? profile.seconds,
      target:
        entry.kind === 'screen'
          ? { screen: entry.screen }
          : { page: context.view.pages.find((page) => page.id === entry.page.id)! },
    });
  }
  if (!profile.rotate && slides.length > 0) {
    const chosen = slides.find((slide) => slide.id === profile.fixed) ?? slides[0]!;
    return { slides: [chosen], skipped };
  }
  return { slides, skipped };
}
