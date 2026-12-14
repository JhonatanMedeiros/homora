import { IconLibraryEntry } from '@/features/catalog/icons/icon-library-entry';
import { StudioEntry } from './studio/studio-entry';
import { WallpaperEntry } from './wallpapers/wallpaper-entry';

/** The wider editors of the appearance: the Theme Studio, wallpapers and icons. */
export function AppearanceEntries() {
  return (
    <>
      <StudioEntry />
      <WallpaperEntry />
      <IconLibraryEntry />
    </>
  );
}
