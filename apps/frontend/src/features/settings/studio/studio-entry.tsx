import { Palette } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';
import { themeLabel } from '../themes/catalog-entries';
import { useAppearance } from '../appearance/index';
import { openThemeStudio } from './studio-store';

/** The way into the Theme Studio from Settings, with a warning while a theme is in use. */
export function StudioEntry() {
  const { activeTheme } = useAppearance().personalization;
  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">{t('studio.entryHint')}</p>
        <Button type="button" className="pointer-coarse:h-11" onClick={openThemeStudio}>
          <Palette data-icon="inline-start" />
          {t('studio.open')}
        </Button>
      </div>
      {activeTheme && (
        <p role="note" className="text-sm">
          {t('themes.activeNote', { name: themeLabel(activeTheme.id, activeTheme.name) })}
        </p>
      )}
    </div>
  );
}
