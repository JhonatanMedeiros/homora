import { useTheme } from '@/hooks/use-theme';
import { useInterfaceStyle } from '@/hooks/use-interface-style';
import { t } from '@/i18n';
import { Segmented } from './segmented';
import { SettingRow } from '@/components/setting-row';

export function InterfaceStyleSettings() {
  const { theme, setTheme } = useTheme();
  const { style, setStyle } = useInterfaceStyle();
  return (
    <>
      <SettingRow label={t('settings.ui.theme')} description={t('settings.ui.themeHint')}>
        <Segmented
          label={t('settings.ui.theme')}
          value={theme}
          onChange={setTheme}
          options={[
            { value: 'light', label: t('settings.ui.light') },
            { value: 'dark', label: t('settings.ui.dark') },
          ]}
        />
      </SettingRow>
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
