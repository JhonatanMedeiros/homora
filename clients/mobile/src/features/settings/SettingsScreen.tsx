import { layout, type NativeColors } from '@homora/design-tokens';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { t } from '../../i18n/i18n';
import { useStyles } from '../../ui/theme';
import { ServerSettings } from '../connection/ServerSettings';
import { NotificationSettings } from '../notifications/NotificationSettings';
import { AboutSettings } from './AboutSettings';
import { AppearanceSettings, WidgetSettings } from './AppearanceSettings';
import { SettingsSection } from './SettingsSection';
import { WatchSettings } from './WatchSettings';

export function SettingsScreen() {
  const styles = useStyles(makeStyles);
  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Text accessibilityRole="header" style={styles.title}>
        {t('settings')}
      </Text>
      <SettingsSection title={t('servers')}>
        <ServerSettings />
      </SettingsSection>
      <WatchSettings />
      <AppearanceSettings />
      <WidgetSettings />
      <SettingsSection title={t('notifications')}>
        <NotificationSettings />
      </SettingsSection>
      <AboutSettings />
    </ScrollView>
  );
}

const makeStyles = (colors: NativeColors) =>
  StyleSheet.create({
    screen: { padding: layout.spacing.lg, gap: layout.spacing.lg },
    title: { color: colors.ink, fontSize: layout.type.title, fontWeight: '600' },
  });
