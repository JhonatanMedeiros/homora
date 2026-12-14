import { lazy, Suspense, useState } from 'react';
import { Shapes } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';

const IconLibraryDialog = lazy(() =>
  import('./icon-library-dialog').then((module) => ({ default: module.IconLibraryDialog })),
);

/** The way into the icon library from Settings. */
export function IconLibraryEntry() {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-muted-foreground">{t('iconLibrary.entryHint')}</p>
      <Button
        type="button"
        variant="outline"
        className="pointer-coarse:h-11"
        onClick={() => setOpen(true)}
      >
        <Shapes data-icon="inline-start" />
        {t('iconLibrary.open')}
      </Button>
      {open && (
        <Suspense fallback={null}>
          <IconLibraryDialog onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </div>
  );
}
