import { useState } from 'react';
import type { Appearance, Personalization } from '@homora/shared';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { usePages } from '@/features/workspace/home-pages/use-pages';
import { t } from '@/i18n';
import { LibraryList } from './library-list';
import { ScheduleEditor } from './schedule-editor';
import type { useWallpaperEditor } from './use-wallpaper-editor';
import { useWeatherWidgets } from './use-weather-widgets';
import { usesOf, type Scope, type Use } from './wallpaper-draft';

type Editor = ReturnType<typeof useWallpaperEditor>;

/** The library, then the schedule of the installation or of one page. */
export function WallpaperEditor({
  editor,
  loaded,
  saved,
  personalization,
}: {
  editor: Editor;
  loaded: NonNullable<Editor['loaded']>;
  /** The installation's look and what differs from it, as screens show them now. */
  saved: Appearance;
  personalization: Personalization;
}) {
  const { view, draft, assets } = loaded;
  const [scope, setScope] = useState<Scope>('installation');
  const { pages } = usePages();
  const widgets = useWeatherWidgets();
  const pageName = (id: number) => pages.find((page) => page.id === id)?.name ?? String(id);

  const describe = (use: Use) => {
    if (use.kind === 'look') return t('wallpapers.use.look');
    if (use.kind === 'theme') return t('wallpapers.use.theme', { name: use.name });
    if (use.kind === 'page') return t('wallpapers.use.page', { name: pageName(use.pageId) });
    return use.scope === 'installation'
      ? t('wallpapers.use.schedule')
      : t('wallpapers.use.pageSchedule', { name: pageName(use.scope) });
  };

  const look = (scope === 'installation' ? undefined : personalization.pages?.[scope]) ?? saved;

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="wallpaper-library" className="flex flex-col gap-3">
        <h3 id="wallpaper-library" className="font-medium">
          {t('wallpapers.library')}
        </h3>
        <p className="text-sm text-muted-foreground">{t('wallpapers.libraryHint')}</p>
        <LibraryList
          library={draft.library}
          usage={(id) => usesOf(id, view, draft).map((use) => describe(use))}
          uploading={editor.busy === 'upload'}
          onUpload={(file) => void editor.upload(file)}
          onChange={(library) => editor.change((current) => ({ ...current, library }))}
        />
      </section>
      <section aria-labelledby="wallpaper-schedule" className="flex flex-col gap-3">
        <h3 id="wallpaper-schedule" className="font-medium">
          {t('wallpapers.schedule')}
        </h3>
        <FormSelect
          aria-label={t('wallpapers.scope')}
          className="sm:w-72"
          value={scope}
          onChange={(event) => {
            const value = event.target.value;
            setScope(value === 'installation' ? value : Number(value));
          }}
        >
          <FormSelectOption value="installation">{t('wallpapers.installation')}</FormSelectOption>
          {pages.map((page) => (
            <FormSelectOption key={page.id} value={page.id}>
              {t('wallpapers.pageScope', { name: page.name })}
            </FormSelectOption>
          ))}
        </FormSelect>
        <p className="text-sm text-muted-foreground">
          {t(scope === 'installation' ? 'wallpapers.installationHint' : 'wallpapers.pageHint')}
        </p>
        <ScheduleEditor
          key={scope}
          plan={draft.plans[scope]}
          look={look}
          assets={assets}
          library={draft.library}
          weather={personalization.wallpapers?.weather}
          widgets={widgets}
          onChange={(plan) =>
            editor.change((current) => {
              const { [scope]: _previous, ...plans } = current.plans;
              return { ...current, plans: plan ? { ...plans, [scope]: plan } : plans };
            })
          }
        />
      </section>
    </div>
  );
}
