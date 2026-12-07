import { layout, type NativeColors } from '@homora/design-tokens';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useServer } from '../../data/ServerProvider';
import { THEMES, type ThemePreference, type WidgetScope } from '../../data/preference-values';
import { loadPreferences, savePreferences } from '../../data/preferences';
import { t } from '../../i18n/i18n';
import type { MessageKey } from '../../i18n/messages';
import { Choices } from '../../ui/components';
import { useStyles, useTheme } from '../../ui/theme';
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

const scopeValue = (scope: WidgetScope) =>
  scope.kind === 'group' ? `group:${scope.id}` : scope.kind;

const scopeOf = (value: string): WidgetScope => {
  if (value.startsWith('group:')) return { kind: 'group', id: Number(value.slice(6)) };
  return { kind: value === 'favorites' ? 'favorites' : 'all' };
};

/** Which services the home-screen widgets show. */
export function WidgetSettings() {
  const { status } = useServer();
  const styles = useStyles(makeStyles);
  // Read on each render: changing the server may reset the choice.
  const [, setChosen] = useState(0);
  const scope = loadPreferences().widgets;
  const groups = status?.groups ?? [];

  function chooseWidgets(value: string) {
    const choice = scopeOf(value);
    savePreferences({ widgets: choice });
    setChosen((count) => count + 1);
    void refreshWidgets().catch((error: unknown) => console.warn(error));
  }

  return (
    <SettingsSection title={t('widgets')}>
      <Text style={styles.muted}>{t('widgetsHint')}</Text>
      <Choices
        label={t('widgets')}
        options={[
          { value: 'all', label: t('filterAll') },
          { value: 'favorites', label: t('filterFavorites') },
          ...groups.map((group) => ({ value: `group:${group.id}`, label: group.name })),
        ]}
        value={scopeValue(scope)}
        onChange={chooseWidgets}
      />
    </SettingsSection>
  );
}

const makeStyles = (colors: NativeColors) =>
  StyleSheet.create({
    muted: { color: colors.muted, fontSize: layout.type.body },
  });
