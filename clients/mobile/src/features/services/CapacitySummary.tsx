import { layout, type NativeColors } from '@homora/design-tokens';
import type { DeviceCapacity } from '@homora/device-contract';
import { StyleSheet, Text, View } from 'react-native';
import { formatPercent, formatTime, t } from '../../i18n/i18n';
import { useStyles } from '../../ui/theme';
import { capacityState } from './capacity';

export function CapacitySummary({ data, cached }: { data: DeviceCapacity; cached: boolean }) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.title}>
        {t('capacityTitle')}
      </Text>
      {data.items.slice(0, 3).map((item) => (
        <View key={item.id} accessible style={styles.row}>
          <Text style={styles.name}>
            {item.name} · {t(item.metric)}
          </Text>
          <Text style={styles.value}>
            {item.percent === null ? '–' : formatPercent(item.percent)}
          </Text>
          <Text style={styles.muted}>
            {t(capacityState(item, cached))}
            {!cached && item.maintenance
              ? ` · ${t(item.maintenance === 'active' ? 'capacityMaintenance' : 'capacityMaintenanceMissing')}`
              : ''}
            {item.observedAt
              ? ` · ${t('capacityObserved', { time: formatTime(item.observedAt) })}`
              : ''}
          </Text>
        </View>
      ))}
      {(data.truncated || data.items.length > 3) && (
        <Text style={styles.muted}>{t('capacityMore')}</Text>
      )}
    </View>
  );
}
const makeStyles = (colors: NativeColors) =>
  StyleSheet.create({
    card: {
      gap: layout.spacing.sm,
      padding: layout.spacing.md,
      borderRadius: layout.radius.xl,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    title: { color: colors.ink, fontSize: 18, fontWeight: '600' },
    row: { gap: 2 },
    name: { color: colors.ink, fontSize: 15, fontWeight: '500' },
    value: { color: colors.ink, fontSize: 20, fontFamily: layout.font.nativeMono },
    muted: { color: colors.muted, fontSize: 13 },
  });
