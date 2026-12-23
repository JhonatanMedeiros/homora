import { layout, type MobileColors } from '@homora/design-tokens';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { t } from '../../i18n/i18n';
import { DOCK_CLEARANCE, useStyles } from '../../ui/theme';
import { AboutSettings } from './AboutSettings';
import { AppearanceSettings } from './AppearanceSettings';
import { DeviceSettings } from './DeviceSettings';
import { NotificationSettingsSection } from './NotificationSettingsSection';
import { ServerSettingsSection } from './ServerSettingsSection';
import { WatchSettings } from './WatchSettings';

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
      <DeviceSettings />
      <NotificationSettingsSection />
      <AboutSettings />
    </ScrollView>
  );
}

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    screen: { padding: layout.spacing.lg, paddingBottom: DOCK_CLEARANCE, gap: layout.spacing.lg },
    title: {
      color: colors.ink,
      fontSize: layout.type.display,
      fontFamily: layout.font.nativeDisplayBlack,
      letterSpacing: -0.6,
    },
  });
