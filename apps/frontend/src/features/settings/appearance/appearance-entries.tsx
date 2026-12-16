import { isPlaygroundMode } from '@/lib/runtime-mode';
import { IconLibraryEntry } from '@/features/catalog/icons/icon-library-entry';
import { StudioEntry } from '../studio/studio-entry';
import { WallpaperEntry } from '../wallpapers/wallpaper-entry';

/** The wider editors of the appearance: the Theme Studio, wallpapers and icons. */
export function AppearanceEntries() {
  // They save on the server, which the Playground does not simulate for them.
  if (isPlaygroundMode()) return null;
  return (
    <>
      <StudioEntry />
      <WallpaperEntry />
      <IconLibraryEntry />
    </>
  );
}
