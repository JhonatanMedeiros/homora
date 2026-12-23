import { layout, type MobileColors } from '@homora/design-tokens';
import type { DeviceServiceDetail, DeviceSlot } from '@homora/device-contract';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { formatPercent, formatTime, t } from '../../i18n/i18n';
import { useStyles, useTheme } from '../../ui/theme';
import { availabilitySummary, latencyPath } from './detail-view';

const CHART_HEIGHT = 60;

/** Availability and latency of one period. */
export function Availability({
  detail,
  savedAt,
}: {
  detail: DeviceServiceDetail;
  /** When a saved answer was received; its period ends there, not now. */
  savedAt: number | null;
}) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const [width, setWidth] = useState(0);
  const barColor: Record<DeviceSlot['status'], string> = {
    up: colors.ok,
    partial: colors.warn,
    down: colors.down,
    unknown: colors.surface,
  };
  const { p50Ms, p95Ms } = detail.latency;
  const origin = Date.parse(detail.start);
  const slots = detail.slots.map((slot, index) => ({
    slot,
    // Each slot starts one `slotMs` after the previous, from `detail.start`.
    key:
      Number.isFinite(origin) && detail.slotMs > 0
        ? String(origin + index * detail.slotMs)
        : `slot-${index + 1}`,
  }));
  const line = width > 0 ? latencyPath(detail.slots, width, CHART_HEIGHT) : '';
  return (
    <>
      <View style={styles.card}>
        <View accessible style={styles.line}>
          <Text style={styles.heading}>{t('availability')}</Text>
          <Text style={styles.figure}>
            {detail.uptimePct === null ? t('noData') : formatPercent(detail.uptimePct)}
          </Text>
        </View>
        <View
          accessible
          accessibilityLabel={availabilitySummary(detail.slots, t)}
          accessibilityRole="image"
          style={styles.bars}
        >
          {slots.map(({ slot, key }) => (
            <View
              key={key}
              style={[
                styles.bar,
                { backgroundColor: barColor[slot.status] },
                // Failures are also taller than the rest, not only another color.
                (slot.status === 'up' || slot.status === 'unknown') && styles.shortBar,
              ]}
            />
          ))}
        </View>
        <Text style={styles.label}>{availabilitySummary(detail.slots, t)}</Text>
        <View style={styles.line}>
          <Text style={styles.caption}>{t('periodStart', { time: formatTime(detail.start) })}</Text>
          <Text style={styles.caption}>
            {savedAt === null ? t('now') : formatTime(new Date(savedAt).toISOString())}
          </Text>
        </View>
      </View>
      <View style={styles.card}>
        <View accessible style={styles.latencyHead}>
          <View>
            <Text style={styles.heading}>{t('latencyTitle')}</Text>
            <Text style={styles.figure}>
              {p50Ms === null ? t('noData') : t('latencyMedian', { value: p50Ms })}
            </Text>
          </View>
          {p95Ms === null ? null : (
            <View style={styles.p95Pill}>
              <Text style={styles.p95Text}>{t('latencyP95', { value: p95Ms })}</Text>
            </View>
          )}
        </View>
        <View
          importantForAccessibility="no-hide-descendants"
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
          style={styles.chart}
        >
          {line ? (
            <Svg
              width={width}
              height={CHART_HEIGHT + 6}
              viewBox={`0 -3 ${width} ${CHART_HEIGHT + 6}`}
            >
              <Path
                d={line}
                fill="none"
                stroke={colors.ember}
                strokeWidth={2.6}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          ) : null}
        </View>
      </View>
    </>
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
    line: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      gap: layout.spacing.sm,
    },
    latencyHead: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: layout.spacing.sm,
    },
    heading: {
      color: colors.muted,
      fontSize: 13,
      fontFamily: layout.font.nativeSansSemiBold,
    },
    label: {
      color: colors.muted,
      fontSize: 12.5,
      fontFamily: layout.font.nativeSansMedium,
    },
    caption: {
      color: colors.muted,
      fontSize: 11.5,
      fontFamily: layout.font.nativeSansSemiBold,
    },
    figure: {
      color: colors.ink,
      fontSize: 22,
      fontFamily: layout.font.nativeDisplayBlack,
      fontVariant: ['tabular-nums'],
    },
    p95Pill: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: layout.radius.pill,
      backgroundColor: colors.emberSoft,
    },
    p95Text: {
      color: colors.emberText,
      fontSize: 11.5,
      fontFamily: layout.font.nativeMono,
      fontVariant: ['tabular-nums'],
    },
    bars: { flexDirection: 'row', alignItems: 'flex-end', height: 34, gap: 3 },
    bar: { flex: 1, height: 34, borderRadius: layout.radius.pill },
    shortBar: { height: 22 },
    chart: { height: CHART_HEIGHT + 6 },
  });
