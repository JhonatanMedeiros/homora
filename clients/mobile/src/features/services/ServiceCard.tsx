import { layout, type MobileColors } from '@homora/design-tokens';
import type { DeviceServiceStatus } from '@homora/device-contract';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatTime, t } from '../../i18n/i18n';
import { OpenIcon } from '../../ui/icons';
import { ServiceIcon } from '../../ui/service-icon';
import { ServiceStatusPill } from '../../ui/StatusPill';
import { useStyles, useTheme } from '../../ui/theme';
import { iconSource } from './icon-source';
import { openAddress } from './open-address';
import { pillText, stateText } from './view';

export function ServiceCard({
  service,
  serverUrl,
  onShow,
  stale = false,
}: {
  service: DeviceServiceStatus;
  serverUrl: string;
  onShow: () => void;
  stale?: boolean;
}) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const state = stateText(service, t, formatTime, stale);
  const latency = service.latencyMs === null ? null : `${service.latencyMs}ms`;
  const down = service.status === 'unavailable' && !service.maintenance;
  const { url } = service;
  return (
    <View style={[styles.card, down && styles.downCard]}>
      <Pressable
        accessibilityLabel={[service.name, state, latency].filter(Boolean).join(', ')}
        accessibilityRole="button"
        onPress={onShow}
        style={({ pressed }) => [styles.body, pressed && styles.pressed]}
      >
        <ServiceIcon
          name={service.name}
          size={40}
          source={iconSource(service.icon, service.name, serverUrl)}
        />
        <Text numberOfLines={2} style={styles.name}>
          {service.name}
        </Text>
        <View style={styles.meta}>
          <ServiceStatusPill service={service} label={pillText(service, t)} />
          {latency ? <Text style={styles.latency}>{latency}</Text> : null}
        </View>
      </Pressable>
      {url ? (
        <Pressable
          accessibilityHint={t('opensBrowser')}
          accessibilityLabel={t('openNamed', { name: service.name })}
          accessibilityRole="link"
          onPress={() => openAddress(url)}
          style={({ pressed }) => [styles.corner, pressed && styles.pressed]}
        >
          <OpenIcon color={colors.muted} size={17} />
        </Pressable>
      ) : null}
    </View>
  );
}

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    card: {
      flex: 1,
      borderRadius: layout.radius.xxl,
      backgroundColor: colors.card,
    },
    downCard: { backgroundColor: colors.downSoft },
    body: { flexGrow: 1, gap: 10, padding: 14 },
    pressed: { opacity: 0.65 },
    name: {
      color: colors.ink,
      fontSize: 15,
      fontFamily: layout.font.nativeSansBold,
      lineHeight: 19,
    },
    meta: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: 4,
    },
    latency: {
      color: colors.muted,
      fontSize: 11,
      fontFamily: layout.font.nativeMono,
      fontVariant: ['tabular-nums'],
    },
    corner: {
      position: 'absolute',
      top: 4,
      right: 4,
      width: layout.control.touch,
      height: layout.control.touch,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
