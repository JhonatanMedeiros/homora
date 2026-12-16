import { useInterfaceStyle } from '@/hooks/use-interface-style';
import { t } from '@/i18n/index';
import { Segmented } from '../segmented';
import { SettingRow } from '@/components/setting-row';
import { ThemeModeSettings } from './theme-mode-settings';

export function InterfaceStyleSettings() {
  const { style, setStyle } = useInterfaceStyle();
  return (
    <>
      <ThemeModeSettings />
      <SettingRow label={t('settings.ui.style')} description={t('settings.ui.styleHint')}>
        <Segmented
          label={t('settings.ui.style')}
          value={style}
          onChange={setStyle}
          options={[
            { value: 'classic', label: t('settings.ui.styleClassic') },
            { value: 'linear', label: t('settings.ui.styleLinear') },
          ]}
        />
      </SettingRow>
    </>
  );
}
