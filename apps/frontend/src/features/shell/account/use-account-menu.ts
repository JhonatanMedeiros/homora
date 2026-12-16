import { useBuildVersion } from '@/hooks/use-build-version';
import { useTheme } from '@/hooks/use-theme';
import { hasUpdate } from '../releases/release-feed';
import { useReleaseFeed } from '../releases/use-release-feed';

/** The theme switch and what the release feed says about the installed version. */
export function useAccountMenu() {
  const { toggleTheme } = useTheme();
  const build = useBuildVersion();
  const feed = useReleaseFeed();
  const installedTag = build?.releaseTag ?? null;
  const updateAvailable = !feed.demo && hasUpdate(installedTag, feed.releases);
  return { toggleTheme, feed, installedTag, updateAvailable };
}
