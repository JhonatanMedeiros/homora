import { layout, type NativeColors } from '@homora/design-tokens';
import type { DeviceHeartbeat } from '@homora/device-contract';
import { StyleSheet, Text, View } from 'react-native';
import { formatTime, t } from '../../i18n/i18n';
import { useStyles } from '../../ui/theme';

/** Passive job state is readable without exposing its token or configuration. */
export function HeartbeatRow({
  heartbeat,
  serviceName,
}: {
  heartbeat: DeviceHeartbeat;
  serviceName?: string;
}) {
  const styles = useStyles(makeStyles);
  const state = heartbeat.maintenance
    ? t('maintenance')
    : heartbeat.status === 'available'
      ? t('online')
      : heartbeat.status === 'unavailable'
        ? t('offline')
        : t('unknown');
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={[
        heartbeat.name,
        state,
        serviceName && t('heartbeatService', { name: serviceName }),
        heartbeat.lastCheckedAt &&
          t('heartbeatLast', { time: formatTime(heartbeat.lastCheckedAt) }),
        heartbeat.manuallyResolved && t('heartbeatManual'),
      ]
        .filter(Boolean)
        .join(', ')}
    >
      <Text style={styles.name}>{heartbeat.name}</Text>
      <Text style={styles.state}>{state}</Text>
      {serviceName && (
        <Text style={styles.muted}>{t('heartbeatService', { name: serviceName })}</Text>
      )}
      {heartbeat.lastCheckedAt && (
        <Text style={styles.muted}>
          {t('heartbeatLast', { time: formatTime(heartbeat.lastCheckedAt) })}
        </Text>
      )}
      {heartbeat.manuallyResolved && <Text style={styles.muted}>{t('heartbeatManual')}</Text>}
    </View>
  );
}
const makeStyles = (colors: NativeColors) =>
  StyleSheet.create({
    row: {
      gap: layout.spacing.sm,
      padding: layout.spacing.md,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: layout.radius.md,
      backgroundColor: colors.card,
    },
    name: { color: colors.ink, fontSize: 15, fontWeight: '500' },
    state: { color: colors.ink, fontSize: 13 },
    muted: { color: colors.muted, fontSize: 12 },
  });
