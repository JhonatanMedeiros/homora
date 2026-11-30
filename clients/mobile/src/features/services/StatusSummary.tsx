import { layout, type NativeColors } from '@homora/design-tokens';
import type { DeviceStatus } from '@homora/device-contract';
import { StyleSheet, Text, View } from 'react-native';
import { t } from '../../i18n/i18n';
import { useStyles, useTheme } from '../../ui/theme';
import { headline } from './view';

/** The health of everything at a glance, whatever the search shows below. */
export function StatusSummary({ status }: { status: DeviceStatus }) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const { online, offline, unknown, degraded } = status.summary;
  const figures = [
    ['online', online, colors.ok],
    ['offline', offline, colors.down],
    // Slow services are also counted as online; the figure appears only when there are any.
    ...(degraded > 0 ? ([['degraded', degraded, colors.warn]] as const) : []),
    ['unknown', unknown, colors.ink],
  ] as const;
  return (
    <View style={styles.card}>
      <Text style={styles.headline}>{headline(status, t)}</Text>
      <View style={styles.figures}>
        {figures.map(([key, value, color]) => (
          <View accessible key={key} style={styles.figure}>
            <Text style={[styles.number, { color }]}>{value}</Text>
            <Text style={styles.label}>{t(key)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const makeStyles = (colors: NativeColors) =>
  StyleSheet.create({
    card: {
      gap: 12,
      padding: 16,
      borderRadius: layout.radius.xl,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    headline: { color: colors.ink, fontSize: 18, fontWeight: '600' },
    figures: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    figure: { flexGrow: 1, gap: 2 },
    number: { fontSize: 28, fontFamily: layout.font.nativeMono },
    label: { color: colors.muted, fontSize: 13 },
  });
