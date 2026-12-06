import { useBrowseState } from '@/features/workspace/use-browse-state';
import { useAppearance } from '@/features/settings/use-appearance';
import { useCustomCss } from '@/features/settings/use-custom-css';
import { useProfile } from '@/features/settings/account/use-profile';
import { useViewPreferences } from '@/hooks/use-view-preferences';
import { useServices } from '@/features/catalog/use-services';

/** The data every screen of the shell reads, and the page-wide appearance it applies. */
export function useShellState() {
  const data = useServices();
  const browse = useBrowseState(data.activePageId);
  const profile = useProfile();
  const viewPrefs = useViewPreferences();
  // Fetches the instance appearance and applies it to the page.
  useAppearance();
  // Adds the custom stylesheet unless this tab is in safe mode (?safe=1).
  useCustomCss();
  return { data, browse, profile, viewPrefs };
}
