import { useMemo } from 'react';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { projectView, type Generic } from './profiles/index';
import type { TvProfile } from './profiles/index';
import type { ScreenProps } from './screens/screen-props';
import { STALE_MS } from './refresh';
import { resolveSlides, type Skipped, type Slide } from './slides/index';
import { useConnectionReadings } from './data/index';
import { useTvData } from './data/index';
import { useTvHosts } from './data/index';
import { widgetAccess } from './profiles/index';

const generic: Generic = {
  service: (n) => t('tv.generic.service', { n }),
  group: (n) => t('tv.generic.group', { n }),
};

export type TvPresentation = ScreenProps & {
  slides: Slide[];
  skipped: Skipped[];
  updatedAt: number | null;
  /** How the display stands with the server. It says nothing about the services. */
  link: 'fresh' | 'stale' | 'reconnecting' | 'offline' | 'recovered';
};

function linkOf({
  failed,
  stale,
  recovered,
}: {
  failed: boolean;
  stale: boolean;
  recovered: boolean;
}): TvPresentation['link'] {
  if (failed) return navigator.onLine === false ? 'offline' : 'reconnecting';
  if (stale) return 'stale';
  return recovered ? 'recovered' : 'fresh';
}

/** What a profile presents now. Null until the first successful read. */
export function useTvView(profile: TvProfile) {
  const { source, updatedAt, failed, recoveredAt } = useTvData();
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
  const stale = failed || now - updatedAt! > STALE_MS;
  const presentation: TvPresentation = {
    view,
    profile,
    hosts,
    widgets,
    readings,
    now,
    updatedAt,
    stale,
    link: linkOf({ failed, stale, recovered: recoveredAt !== null }),
    slides,
    skipped,
  };
  return { presentation, failed };
}
