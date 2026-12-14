import { lazy, Suspense, useState } from 'react';
import { Images } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';

const WallpaperDialog = lazy(() =>
  import('./wallpaper-dialog').then((module) => ({ default: module.WallpaperDialog })),
);

/** The way into the wallpaper library and schedules from Settings. */
export function WallpaperEntry() {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-muted-foreground">{t('wallpapers.entryHint')}</p>
      <Button
        type="button"
        variant="outline"
        className="pointer-coarse:h-11"
        onClick={() => setOpen(true)}
      >
        <Images data-icon="inline-start" />
        {t('wallpapers.open')}
      </Button>
      {open && (
        <Suspense fallback={null}>
          <WallpaperDialog onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </div>
  );
}
