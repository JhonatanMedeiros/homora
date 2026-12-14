import { StudioEntry } from './studio/studio-entry';
import { WallpaperEntry } from './wallpapers/wallpaper-entry';

/** The wider editors of the appearance: the Theme Studio and the wallpapers. */
export function AppearanceEntries() {
  return (
    <>
      <StudioEntry />
      <WallpaperEntry />
    </>
  );
}
