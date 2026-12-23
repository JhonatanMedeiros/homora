import { layout, type MobileColors } from '@homora/design-tokens';
import type { DeviceHeartbeat } from '@homora/device-contract';
import { StyleSheet, Text, View } from 'react-native';
import { formatTime, t } from '../../i18n/i18n';
import { StatusPill } from '../../ui/StatusPill';
import type { Tone } from '../../ui/status-color';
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
  const tone: Tone = heartbeat.maintenance
    ? 'maintenance'
    : heartbeat.status === 'available'
      ? 'up'
      : heartbeat.status === 'unavailable'
        ? 'down'
        : 'unknown';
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
      <View style={styles.top}>
        <Text style={styles.name}>{heartbeat.name}</Text>
        <StatusPill tone={tone} label={state} />
      </View>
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

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    row: {
      gap: 6,
      padding: 14,
      borderRadius: layout.radius.xxl,
      backgroundColor: colors.card,
    },
    top: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: layout.spacing.sm,
    },
    name: {
      flex: 1,
      color: colors.ink,
      fontSize: 15,
      fontFamily: layout.font.nativeSansBold,
    },
    muted: {
      color: colors.muted,
      fontSize: 12,
      fontFamily: layout.font.nativeSansMedium,
    },
  });
