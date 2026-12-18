import { layout, type NativeColors } from '@homora/design-tokens';
import type { DeviceServiceDetail, DeviceSlot } from '@homora/device-contract';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { formatPercent, formatTime, t } from '../../i18n/i18n';
import { useStyles, useTheme } from '../../ui/theme';
import { availabilitySummary, latencyPath } from './detail-view';

const CHART_HEIGHT = 56;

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
    unknown: colors.border,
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
  return (
    <>
      <View style={styles.card}>
        <View accessible style={styles.line}>
          <Text style={styles.label}>{t('availability')}</Text>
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
          <Text style={styles.label}>{t('periodStart', { time: formatTime(detail.start) })}</Text>
          <Text style={styles.label}>
            {savedAt === null ? t('now') : formatTime(new Date(savedAt).toISOString())}
          </Text>
        </View>
      </View>
      <View style={styles.card}>
        <View accessible>
          <Text style={styles.label}>{t('latencyTitle')}</Text>
          <Text style={styles.figure}>
            {p50Ms === null ? t('noData') : t('latencyMedian', { value: p50Ms })}
          </Text>
          {p95Ms === null ? null : (
            <Text style={styles.label}>{t('latencyP95', { value: p95Ms })}</Text>
          )}
        </View>
        <View
          importantForAccessibility="no-hide-descendants"
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
          style={styles.chart}
        >
          {width > 0 ? (
            <Svg
              width={width}
              height={CHART_HEIGHT + 4}
              viewBox={`0 -2 ${width} ${CHART_HEIGHT + 4}`}
            >
              <Path
                d={latencyPath(detail.slots, width, CHART_HEIGHT)}
                fill="none"
                stroke={colors.ember}
                strokeWidth={2}
              />
            </Svg>
          ) : null}
        </View>
      </View>
    </>
  );
}

const makeStyles = (colors: NativeColors) =>
  StyleSheet.create({
    card: {
      gap: layout.spacing.sm,
      padding: layout.spacing.lg,
      borderRadius: layout.radius.xxl,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    line: { flexDirection: 'row', justifyContent: 'space-between', gap: layout.spacing.sm },
    label: { color: colors.muted, fontSize: 13 },
    figure: { color: colors.ink, fontSize: 18, fontFamily: layout.font.nativeMono },
    bars: { flexDirection: 'row', alignItems: 'flex-end', height: 32, gap: 2 },
    bar: { flex: 1, height: 32, borderRadius: 2 },
    shortBar: { height: 22 },
    chart: { height: CHART_HEIGHT + 4 },
  });
