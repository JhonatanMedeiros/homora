import { t } from '@/i18n';
import { themeLabel } from '../themes/catalog-entries';
import type { Studio } from './use-studio';

/** Which look the editor is changing, and what saving it does. */
export function StudioTarget({ studio }: { studio: Studio }) {
  const local = studio.view?.state.themes.find((theme) => theme.id === studio.target);
  const use = studio.official
    ? 'themes.editing.official'
    : studio.inUse
      ? 'themes.editing.inUse'
      : 'themes.editing.unused';
  return (
    <div className="mb-4 flex flex-col gap-1 text-sm">
      <p className="font-medium">
        {t('themes.editing', { name: themeLabel(studio.target, local?.name) })}
      </p>
      <p className="text-muted-foreground">{t(use)}</p>
    </div>
  );
}
