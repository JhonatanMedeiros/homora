import { layout, type MobileColors } from '@homora/design-tokens';
import type { DeviceCapacity } from '@homora/device-contract';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { formatPercent, formatTime, t } from '../../i18n/i18n';
import { useStyles } from '../../ui/theme';
import { capacityAnswerStale, capacityState } from './capacity';

export function CapacitySummary({
  data,
  generatedAt,
  failed,
}: {
  data: DeviceCapacity;
  generatedAt: string;
  failed: boolean;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  const cached = capacityAnswerStale(generatedAt, now, failed);
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.title}>
        {t('capacityTitle')}
      </Text>
      {data.items.slice(0, 3).map((item, index) => (
        <View key={item.id} accessible style={[styles.row, index > 0 && styles.rule]}>
          <View style={styles.topLine}>
            <Text style={styles.name}>
              {item.name} · {t(item.metric)}
            </Text>
            <Text style={styles.value}>
              {item.percent === null ? '–' : formatPercent(item.percent)}
            </Text>
          </View>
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

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    card: {
      gap: 10,
      padding: layout.spacing.lg,
      borderRadius: layout.radius.card,
      backgroundColor: colors.card,
    },
    title: {
      color: colors.ink,
      fontSize: 16,
      fontFamily: layout.font.nativeDisplay,
    },
    row: { gap: 3 },
    rule: {
      paddingTop: 10,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
    },
    topLine: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      gap: layout.spacing.sm,
    },
    name: {
      flex: 1,
      color: colors.ink,
      fontSize: 14,
      fontFamily: layout.font.nativeSansSemiBold,
    },
    value: {
      color: colors.ink,
      fontSize: 18,
      fontFamily: layout.font.nativeDisplayBlack,
      fontVariant: ['tabular-nums'],
    },
    muted: {
      color: colors.muted,
      fontSize: 12.5,
      fontFamily: layout.font.nativeSansMedium,
    },
  });
