import { THEMES, type ThemePreference } from '../../data/preference-values';
import { t } from '../../i18n/i18n';
import type { MessageKey } from '../../i18n/messages';
import { Choices } from '../../ui/components';
import { useTheme } from '../../ui/theme';
import { refreshWidgets } from '../widgets/background';
import { SettingsSection } from './SettingsSection';

const THEME_LABELS: Record<ThemePreference, MessageKey> = {
  system: 'themeSystem',
  light: 'themeLight',
  dark: 'themeDark',
};

/** Light, dark or follow the phone; the widgets are drawn again with the choice. */
export function AppearanceSettings() {
  const { preference, setPreference } = useTheme();

  function choose(theme: ThemePreference) {
    setPreference(theme);
    void refreshWidgets().catch((error: unknown) => console.warn(error));
  }

  return (
    <SettingsSection title={t('appearance')}>
      <Choices
        label={t('appearance')}
        options={THEMES.map((theme) => ({ value: theme, label: t(THEME_LABELS[theme]) }))}
        value={preference}
        onChange={choose}
      />
    </SettingsSection>
  );
}
