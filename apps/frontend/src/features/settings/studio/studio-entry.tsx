import { Palette } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';
import { openThemeStudio } from './studio-store';

/** The way into the Theme Studio from Settings. */
export function StudioEntry() {
  return (
    <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-muted-foreground">{t('studio.entryHint')}</p>
      <Button type="button" className="pointer-coarse:h-11" onClick={openThemeStudio}>
        <Palette data-icon="inline-start" />
        {t('studio.open')}
      </Button>
    </div>
  );
}
