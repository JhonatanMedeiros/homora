import { useBrowseState } from '@/features/workspace/use-browse-state';
import { useAppearance } from '@/features/settings/appearance/index';
import { useCustomCss } from '@/features/settings/custom-css/index';
import { useProfile } from '@/features/settings/account/use-profile';
import { useViewPreferences } from '@/hooks/use-view-preferences';
import { usePageAppearance } from '@/lib/page-appearance-scope';
import { useServices } from '@/features/catalog/use-services';

/**
 * The data every screen of the shell reads, and the page-wide appearance it applies. `paged` says
 * whether this screen is one of a dashboard page, which then wears that page's look.
 */
export function useShellState(paged: boolean) {
  const data = useServices();
  const browse = useBrowseState(data.activePageId);
  const profile = useProfile();
  const viewPrefs = useViewPreferences();
  // Fetches the instance appearance and applies it to the page.
  useAppearance();
  usePageAppearance(paged ? data.activePageId : null);
  // Adds the custom stylesheet unless this tab is in safe mode (?safe=1).
  useCustomCss();
  return { data, browse, profile, viewPrefs };
}
