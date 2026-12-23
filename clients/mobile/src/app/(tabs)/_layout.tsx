import type { NativeColors } from '@homora/design-tokens';
import { Tabs } from 'expo-router/js-tabs';
import { StyleSheet, View } from 'react-native';
import { useServer } from '../../data/ServerProvider';
import { t } from '../../i18n/i18n';
import { HomeIcon, HostsIcon, IncidentsIcon, ListIcon, SettingsIcon } from '../../ui/icons';
import { useTheme } from '../../ui/theme';

type TabIcon = { focused: boolean; size: number };
type Icon = typeof HomeIcon;

/** The chosen tab sits on a pill of ember, besides its bolder label. */
const tabIcon = (Icon: Icon, colors: NativeColors) =>
  function TabBarIcon({ focused, size }: TabIcon) {
    return (
      <View style={[styles.pill, focused && { backgroundColor: colors.emberSoft }]}>
        <Icon color={focused ? colors.emberText : colors.muted} size={size - 2} />
      </View>
    );
  };

/** Only sections that exist have a tab. Back returns to the first one before leaving the app. */
export default function TabsLayout() {
  const { colors } = useTheme();
  const { status } = useServer();
  const hosts = status?.features.includes('hosts') ?? false;
  const offline = status?.summary.offline ?? 0;
  return (
    <Tabs
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('home'),
          tabBarIcon: tabIcon(HomeIcon, colors),
        }}
      />
      <Tabs.Screen
        name="incidents"
        options={{
          title: t('incidentsTab'),
          tabBarIcon: tabIcon(IncidentsIcon, colors),
          // How many services are offline right now, which is what the timeline opens with.
          tabBarBadge: offline > 0 ? offline : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.down, color: colors.background },
        }}
      />
      <Tabs.Screen
        name="hosts"
        options={{
          title: t('hosts'),
          tabBarIcon: tabIcon(HostsIcon, colors),
          // Only a server with a source of hosts or containers has this section.
          href: hosts ? undefined : null,
        }}
      />
      <Tabs.Screen
        name="proposals"
        options={{ title: t('reviewInbox'), tabBarIcon: tabIcon(ListIcon, colors) }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: t('settings'),
          tabBarIcon: tabIcon(SettingsIcon, colors),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  pill: {
    width: 56,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 15,
  },
});
