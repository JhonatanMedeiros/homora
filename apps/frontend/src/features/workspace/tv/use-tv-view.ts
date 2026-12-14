import { useMemo } from 'react';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { projectView, type Generic } from './privacy';
import type { TvProfile } from './profile';
import type { ScreenProps } from './screens/screen-props';
import { resolveSlides, type Skipped, type Slide } from './slides';
import { useConnectionReadings } from './use-connection-readings';
import { useTvData } from './use-tv-data';
import { useTvHosts } from './use-tv-hosts';
import { widgetAccess } from './widget-policy';

const generic: Generic = {
  service: (n) => t('tv.generic.service', { n }),
  group: (n) => t('tv.generic.group', { n }),
};

/** Older than this, the figures no longer say how things are. */
const STALE_MS = 90_000;

export type TvPresentation = ScreenProps & {
  slides: Slide[];
  skipped: Skipped[];
  updatedAt: number | null;
};

/** What a profile presents now. Null until the first successful read. */
export function useTvView(profile: TvProfile) {
  const { source, updatedAt, failed } = useTvData();
  const now = Math.max(useNow(10_000), updatedAt ?? 0);
  const view = useMemo(
    () => source && projectView(source, profile.privacy, generic, now),
    [source, profile.privacy, now],
  );
  const hosts = useTvHosts(profile, view, source);
  const allowedPages = new Set(view?.pages.map((page) => page.id));
  const widgets = (source?.widgets ?? []).filter(
    (widget) =>
      allowedPages.has(widget.pageId) && widgetAccess(widget, profile.privacy).access !== 'hidden',
  );
  const readings = useConnectionReadings(widgets);

  if (!source || !view) return { presentation: null, failed };
  const { slides, skipped } = resolveSlides(profile, {
    view,
    pageIds: source.pages.map((page) => page.id),
    hasHosts: hosts.length > 0,
  });
  const presentation: TvPresentation = {
    view,
    profile,
    hosts,
    widgets,
    readings,
    now,
    updatedAt,
    stale: failed || now - updatedAt! > STALE_MS,
    slides,
    skipped,
  };
  return { presentation, failed };
}
