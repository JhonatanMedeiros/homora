import { layout, type NativeColors } from '@homora/design-tokens';
import type { DeviceServiceStatus } from '@homora/device-contract';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatTime, t } from '../../i18n/i18n';
import { OpenIcon } from '../../ui/icons';
import { ServiceIcon } from '../../ui/service-icon';
import { statusColor } from '../../ui/status-color';
import { useStyles, useTheme } from '../../ui/theme';
import { iconSource } from './icon-source';
import { openAddress } from './open-address';
import { stateText } from './view';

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
  const color = statusColor(colors, service);
  const state = stateText(service, t, formatTime, stale);
  const latency = service.latencyMs === null ? null : `${service.latencyMs} ms`;
  const { url } = service;
  return (
    <View style={[styles.card, service.status === 'unavailable' && { borderColor: colors.down }]}>
      <Pressable
        accessibilityLabel={[service.name, state, latency].filter(Boolean).join(', ')}
        accessibilityRole="button"
        onPress={onShow}
        style={({ pressed }) => [styles.body, pressed && styles.pressed]}
      >
        <ServiceIcon
          name={service.name}
          source={iconSource(service.icon, service.name, serverUrl)}
        />
        <Text numberOfLines={2} style={styles.name}>
          {service.name}
        </Text>
        <View style={styles.stateLine}>
          <View
            style={[
              styles.light,
              service.status === 'unknown'
                ? { borderWidth: 1.5, borderColor: color }
                : { backgroundColor: color },
            ]}
          />
          <Text style={[styles.state, { color }]}>{state}</Text>
        </View>
        {latency ? <Text style={styles.latency}>{latency}</Text> : null}
      </Pressable>
      {url ? (
        <Pressable
          accessibilityHint={t('opensBrowser')}
          accessibilityLabel={t('openNamed', { name: service.name })}
          accessibilityRole="link"
          onPress={() => openAddress(url)}
          style={({ pressed }) => [styles.corner, pressed && styles.pressed]}
        >
          <OpenIcon color={colors.muted} size={20} />
        </Pressable>
      ) : null}
    </View>
  );
}

const makeStyles = (colors: NativeColors) =>
  StyleSheet.create({
    card: {
      flex: 1,
      borderRadius: layout.radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    body: { flexGrow: 1, gap: layout.spacing.sm, padding: layout.spacing.md },
    pressed: { opacity: 0.6 },
    name: { color: colors.ink, fontSize: 15, fontWeight: '500' },
    stateLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    light: { width: 8, height: 8, borderRadius: 3 },
    state: { flexShrink: 1, fontSize: 13 },
    latency: { color: colors.muted, fontSize: 12, fontFamily: layout.font.nativeMono },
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
