import { useState } from 'react';
import { sameThemeName } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { Spinner } from '@homora/ui/spinner';
import { t, type MessageKey } from '@/i18n';
import { newThemeId, themeLabel } from '../themes/catalog-entries';
import { ThemeNameDialog } from '../themes/theme-name-dialog';
import type { Studio } from './use-studio';

function label({ official, pageId, inUse }: Studio): MessageKey {
  if (official) return 'themes.saveAs';
  if (pageId !== null) return 'pageLook.save';
  return inUse ? 'studio.save' : 'themes.saveTheme';
}

/** The explicit save. An official theme cannot change, so it asks for the name of a copy. */
export function StudioSave({ studio }: { studio: Studio }) {
  const [naming, setNaming] = useState(false);
  const { official } = studio;
  const blocked = studio.busy !== null || studio.problems.length > 0;

  async function saveAs(name: string) {
    const id = newThemeId();
    const done = await studio.write(
      [
        { type: 'create-theme', id, name, settings: studio.draft },
        { type: 'set-active', themeId: id },
      ],
      { target: id },
    );
    if (done) setNaming(false);
  }

  return (
    <>
      <Button
        type="button"
        className="pointer-coarse:h-11"
        disabled={blocked || (!official && !studio.dirty)}
        onClick={() => (official ? setNaming(true) : void studio.save())}
      >
        {studio.busy === 'save' && <Spinner data-icon="inline-start" />}
        {t(label(studio))}
      </Button>
      {naming && (
        <ThemeNameDialog
          title={t('themes.saveAs')}
          description={t('themes.saveAsText')}
          confirm={t('themes.create')}
          initial={t('themes.copyOf', { name: themeLabel(studio.target) }).slice(0, 40)}
          taken={(name) =>
            (studio.view?.state.themes ?? []).some((theme) => sameThemeName(theme.name, name))
          }
          error={studio.error}
          onSubmit={(name) => void saveAs(name)}
          onClose={() => setNaming(false)}
        />
      )}
    </>
  );
}
