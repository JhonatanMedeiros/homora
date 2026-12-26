import { useBuildVersion } from '@/hooks/use-build-version';
import { useThemeShortcut } from '@/hooks/use-theme-shortcut';
import { hasUpdate } from '../releases/index';
import { useReleaseFeed } from '../releases/index';

/** The theme switch and what the release feed says about the installed version. */
export function useAccountMenu() {
  const { label: themeLabel, activate: toggleTheme } = useThemeShortcut();
  const build = useBuildVersion();
  const feed = useReleaseFeed();
  const installedTag = build?.releaseTag ?? null;
  const updateAvailable = !feed.demo && hasUpdate(installedTag, feed.releases);
  return { themeLabel, toggleTheme, feed, installedTag, updateAvailable };
}
