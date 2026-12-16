import { SettingsGroup } from '@/components/setting-row';
import { t } from '@/i18n';
import { CardAppearanceRows } from '../card-appearance-rows';
import { ThemeModeSettings } from '../theme-mode-settings';
import { StudioColorControls } from './studio-color-controls';
import { StudioChoiceRows } from './studio-surface-controls';
import { StudioWallpaperControls } from './studio-wallpaper-controls';
import type { Studio } from './use-studio';

export function StudioControls({ studio }: { studio: Studio }) {
  const { draft, patch } = studio;
  return (
    <div className="flex flex-col gap-4">
      <SettingsGroup id="studio-colors" title={t('studio.colors')}>
        <StudioColorControls studio={studio} />
      </SettingsGroup>
      <SettingsGroup id="studio-surfaces" title={t('studio.surfaces')}>
        <StudioChoiceRows
          draft={draft}
          fields={['surface', 'border', 'radius', 'spacing']}
          onChange={patch}
        />
      </SettingsGroup>
      <SettingsGroup id="studio-cards" title={t('studio.cards')}>
        <CardAppearanceRows draft={draft} onChange={(change) => patch(change)} />
        {draft.blur && (
          <StudioChoiceRows draft={draft} fields={['blurStrength']} onChange={patch} />
        )}
      </SettingsGroup>
      <SettingsGroup id="studio-wallpaper" title={t('studio.wallpaper')}>
        <StudioWallpaperControls
          wallpaper={draft.wallpaper}
          uploading={studio.busy === 'upload'}
          library={studio.library}
          onChoose={studio.choose}
          onUpload={(file) => void studio.upload(file)}
          onChange={(wallpaper, tag) => patch({ wallpaper }, tag ?? null)}
        />
      </SettingsGroup>
      <SettingsGroup id="studio-browser" title={t('studio.browser')} hint={t('studio.browserHint')}>
        <ThemeModeSettings />
      </SettingsGroup>
    </div>
  );
}
