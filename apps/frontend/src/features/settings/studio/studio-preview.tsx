import { useState, type ReactNode } from 'react';
import type { ThemeName } from '@homora/shared';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
import { AppearanceScopeBox } from '../appearance-scope-box';
import { Segmented } from '../segmented';
import { PreviewExamples } from './preview-examples';
import type { Studio } from './use-studio';

/**
 * The draft (or what is saved, to compare) on the current page and on examples. `inert` keeps
 * the whole preview out of reach: nothing in it can be focused, opened or changed.
 */
export function StudioPreview({ studio, page }: { studio: Studio; page: ReactNode }) {
  const current = useTheme().theme;
  const [theme, setTheme] = useState<ThemeName>(current);
  const [side, setSide] = useState<'before' | 'after'>('after');
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <Segmented<ThemeName>
          label={t('studio.previewTheme')}
          value={theme}
          onChange={setTheme}
          options={[
            { value: 'light', label: t('theme.mode.light') },
            { value: 'dark', label: t('theme.mode.dark') },
          ]}
        />
        <Segmented<'before' | 'after'>
          label={t('studio.compare')}
          value={side}
          onChange={setSide}
          options={[
            { value: 'before', label: t('studio.compare.before') },
            { value: 'after', label: t('studio.compare.after') },
          ]}
        />
        <p className="text-sm text-muted-foreground">{t('studio.previewNote')}</p>
      </div>
      <AppearanceScopeBox
        appearance={side === 'before' ? studio.savedAppearance : studio.draftAppearance}
        theme={theme}
        data-testid="studio-preview"
        className="rounded-lg border p-4"
      >
        <div inert className="flex flex-col gap-6">
          <section className="flex flex-col gap-2">
            <h3 className="text-base font-semibold">{t('studio.yourPage')}</h3>
            {page}
          </section>
          <section className="flex flex-col gap-2">
            <h3 className="text-base font-semibold">{t('studio.examples')}</h3>
            <PreviewExamples />
          </section>
        </div>
      </AppearanceScopeBox>
    </div>
  );
}
