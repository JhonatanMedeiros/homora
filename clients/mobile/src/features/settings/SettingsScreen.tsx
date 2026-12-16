import { layout, type NativeColors } from '@homora/design-tokens';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { t } from '../../i18n/i18n';
import { useStyles } from '../../ui/theme';
import { AboutSettings } from './AboutSettings';
import { AppearanceSettings } from './AppearanceSettings';
import { NotificationSettingsSection } from './NotificationSettingsSection';
import { ServerSettingsSection } from './ServerSettingsSection';
import { WatchSettings } from './WatchSettings';
import { HomeScreenSettings } from './HomeScreenSettings';

export function SettingsScreen() {
  const styles = useStyles(makeStyles);
  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Text accessibilityRole="header" style={styles.title}>
        {t('settings')}
      </Text>
      <ServerSettingsSection />
      <WatchSettings />
      <AppearanceSettings />
      <HomeScreenSettings />
      <NotificationSettingsSection />
      <AboutSettings />
    </ScrollView>
  );
}

const makeStyles = (colors: NativeColors) =>
  StyleSheet.create({
    screen: { padding: layout.spacing.lg, gap: layout.spacing.lg },
    title: { color: colors.ink, fontSize: layout.type.title, fontWeight: '600' },
  });
