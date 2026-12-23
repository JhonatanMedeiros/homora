import { layout, type MobileColors } from '@homora/design-tokens';
import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useServer } from '../../data/ServerProvider';
import { t } from '../../i18n/i18n';
import { HomeIcon, HostsIcon, IncidentsIcon, ListIcon, SettingsIcon } from '../../ui/icons';
import { useStyles, useTheme } from '../../ui/theme';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const TAB_ICONS = {
  index: HomeIcon,
  incidents: IncidentsIcon,
  hosts: HostsIcon,
  proposals: ListIcon,
  settings: SettingsIcon,
} as const;

function FloatingDock({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
  showHosts,
  offline,
}: TabBarProps & { showHosts: boolean; offline: number }) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const visible = state.routes.filter((route) => route.name !== 'hosts' || showHosts);

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(insets.bottom, 12) }]}>
      <View accessibilityRole="tablist" style={styles.dock}>
        {visible.map((route) => {
          const focused = state.routes[state.index]?.key === route.key;
          const options = descriptors[route.key]?.options;
          const label = typeof options?.title === 'string' ? options.title : route.name;
          const Icon = TAB_ICONS[route.name as keyof typeof TAB_ICONS] ?? HomeIcon;
          const badge = route.name === 'incidents' && offline > 0 ? offline : null;

          const onPress = () => {
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          };

          return (
            <Pressable
              accessibilityLabel={badge ? `${label}, ${badge}` : label}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              key={route.key}
              onPress={onPress}
              style={({ pressed }) => [
                styles.item,
                focused && styles.activeItem,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.iconWrap}>
                <Icon color={focused ? colors.onEmber : colors.dockInk} size={20} />
                {badge === null ? null : (
                  <View style={styles.badge}>
                    <Text allowFontScaling={false} style={styles.badgeText}>
                      {badge > 99 ? '99+' : String(badge)}
                    </Text>
                  </View>
                )}
              </View>
              {focused ? (
                <Text numberOfLines={1} style={styles.activeLabel}>
                  {label}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Only sections that exist have a tab. Back returns to the first one before leaving the app. */
export default function TabsLayout() {
  const { status } = useServer();
  const hosts = status?.features.includes('hosts') ?? false;
  const offline = status?.summary.offline ?? 0;
  return (
    <Tabs
      backBehavior="history"
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <FloatingDock {...props} offline={offline} showHosts={hosts} />}
    >
      <Tabs.Screen name="index" options={{ title: t('home') }} />
      <Tabs.Screen name="incidents" options={{ title: t('incidentsTab') }} />
      <Tabs.Screen
        name="hosts"
        options={{
          title: t('hosts'),
          // Only a server with a source of hosts or containers has this section.
          href: hosts ? undefined : null,
        }}
      />
      <Tabs.Screen name="proposals" options={{ title: t('reviewInbox') }} />
      <Tabs.Screen name="settings" options={{ title: t('settings') }} />
    </Tabs>
  );
}

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    wrap: {
      position: 'absolute',
      left: layout.spacing.lg,
      right: layout.spacing.lg,
      alignItems: 'center',
    },
    dock: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      width: '100%',
      maxWidth: 400,
      padding: 6,
      borderRadius: layout.radius.pill,
      backgroundColor: colors.dock,
      elevation: 10,
      shadowColor: '#000000',
      shadowOpacity: 0.28,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 8 },
    },
    item: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      minWidth: 44,
      height: layout.control.touch,
      paddingHorizontal: 10,
      borderRadius: layout.radius.pill,
    },
    activeItem: {
      backgroundColor: colors.ember,
      paddingHorizontal: 14,
      flexShrink: 1,
    },
    pressed: { opacity: 0.78 },
    iconWrap: { position: 'relative' },
    activeLabel: {
      color: colors.onEmber,
      fontSize: 13,
      fontFamily: layout.font.nativeDisplay,
    },
    badge: {
      position: 'absolute',
      top: -6,
      right: -9,
      minWidth: 16,
      height: 16,
      paddingHorizontal: 4,
      borderRadius: layout.radius.pill,
      backgroundColor: colors.down,
      alignItems: 'center',
      justifyContent: 'center',
    },
    badgeText: {
      color: '#ffffff',
      fontSize: 10,
      fontFamily: layout.font.nativeDisplay,
    },
  });
