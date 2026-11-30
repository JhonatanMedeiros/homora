import { Tabs } from 'expo-router/js-tabs';
import { t } from '../../i18n/i18n';
import { IncidentsIcon, ServicesIcon, SettingsIcon } from '../../ui/icons';
import { useTheme } from '../../ui/theme';

type TabIcon = { color: unknown; size: number };

const servicesIcon = ({ color, size }: TabIcon) => (
  <ServicesIcon color={String(color)} size={size} />
);
const incidentsIcon = ({ color, size }: TabIcon) => (
  <IncidentsIcon color={String(color)} size={size} />
);
const settingsIcon = ({ color, size }: TabIcon) => (
  <SettingsIcon color={String(color)} size={size} />
);

/** Only sections that exist have a tab. Back returns to the first one before leaving the app. */
export default function TabsLayout() {
  const { colors } = useTheme();
  return (
    <Tabs
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('services'),
          tabBarIcon: servicesIcon,
        }}
      />
      <Tabs.Screen
        name="incidents"
        options={{
          title: t('incidentsTab'),
          tabBarIcon: incidentsIcon,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: t('settings'),
          tabBarIcon: settingsIcon,
        }}
      />
    </Tabs>
  );
}
