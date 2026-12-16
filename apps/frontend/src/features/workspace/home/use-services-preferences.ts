import { useState, type Dispatch, type SetStateAction } from 'react';
import { useResourceLinks } from '@/features/integrations/use-resource-links';
import { useTags } from '@/features/catalog/use-tags';
import { useCardWidgets } from '@/features/workspace/widgets/use-card-widgets';
import { useMinWidth } from '@/hooks/use-min-width';
import { useIsMobile } from '@/hooks/use-mobile';
import { useSearchParam } from '@/hooks/use-search-param';
import { useTopBar } from '@/hooks/use-top-bar';
import { useViewPreferences } from '@/hooks/use-view-preferences';

/** What the Services view reads from the person and the device, before any data is loaded. */
export function useServicesPreferences() {
  const cardWidgets = useCardWidgets();
  const resourceLinks = useResourceLinks();
  const [resourceReview, setResourceReview] = useState<number | null>(null);
  const [topBar] = useTopBar();
  const mobile = useIsMobile();
  const viewPrefs = useViewPreferences();
  const wide = useMinWidth(1280);
  const extraWide = useMinWidth(1536);
  const { tags: tagMap, reload: reloadTags } = useTags();
  // The tag lives in the URL with the other filters, so a link opens the same cards.
  const [tagFilter, setTagParam] = useSearchParam('tag');
  const setTagFilter: Dispatch<SetStateAction<string | null>> = (next) =>
    setTagParam(typeof next === 'function' ? next(tagFilter) : next);
  return {
    cardWidgets,
    resourceLinks,
    resourceReview,
    setResourceReview,
    topBar,
    mobile,
    viewPrefs,
    wide,
    extraWide,
    tagMap,
    reloadTags,
    tagFilter,
    setTagFilter,
  };
}
