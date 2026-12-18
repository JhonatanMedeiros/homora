import { layout, type NativeColors } from '@homora/design-tokens';
import type { DeviceStatus } from '@homora/device-contract';
import { StyleSheet, Text, View } from 'react-native';
import { useEffect, useState } from 'react';
import { formatTime, t } from '../../i18n/i18n';
import { useStyles, useTheme } from '../../ui/theme';
import { headline } from './view';
import { capacityAnswerStale } from './capacity';
import { CapacitySummary } from './CapacitySummary';
import { cardGroups } from './cards';
import { WindowStrip } from './WindowStrip';

const NONE: ReadonlySet<number> = new Set();

/** The health of everything at a glance, whatever the search shows below. */
export function StatusSummary({
  status,
  failed = false,
  stale = false,
}: {
  status: DeviceStatus;
  failed?: boolean;
  /** How things were, which the headline says. */
  stale?: boolean;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const { online, offline, unknown, degraded } = status.summary;
  const figures = [
    ['online', online, colors.ok],
    ['offline', offline, colors.down],
    // Slow services are also counted as online; the figure appears only when there are any.
    ...(degraded > 0 ? ([['degraded', degraded, colors.warn]] as const) : []),
    ['unknown', unknown, colors.muted],
  ] as const;
  // The windows follow the order of the list below.
  const services = cardGroups(status, { query: '', filter: 'all', favorites: NONE }).flatMap(
    (group) => group.services,
  );
  return (
    <>
      <View style={styles.card}>
        <Text style={styles.headline}>
          {stale
            ? t('headlineAt', {
                time: formatTime(status.generatedAt),
                headline: headline(status, t),
              })
            : headline(status, t)}
        </Text>
        {services.length > 0 ? <WindowStrip services={services} /> : null}
        <View style={styles.figures}>
          {figures.map(([key, value, color]) => (
            <View accessible key={key} style={styles.figure}>
              <Text style={[styles.number, { color }]}>{value}</Text>
              <Text style={styles.label}>{t(key)}</Text>
            </View>
          ))}
        </View>
      </View>
      {status.capacity?.items.length ? (
        <CapacitySummary
          data={status.capacity}
          cached={capacityAnswerStale(status.generatedAt, now, failed)}
        />
      ) : null}
    </>
  );
}

const makeStyles = (colors: NativeColors) =>
  StyleSheet.create({
    card: {
      gap: layout.spacing.md,
      padding: layout.spacing.lg,
      borderRadius: layout.radius.xxl,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    headline: {
      color: colors.ink,
      fontSize: layout.type.headline,
      fontWeight: '600',
      lineHeight: 24,
    },
    figures: { flexDirection: 'row', flexWrap: 'wrap', gap: layout.spacing.sm },
    figure: {
      // Sized by its words, so a long label moves to the next line instead of being cut.
      flexGrow: 1,
      gap: 2,
      paddingHorizontal: layout.spacing.md,
      paddingVertical: layout.spacing.sm,
      borderRadius: layout.radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
    },
    number: { fontSize: 22, fontFamily: layout.font.nativeMono },
    label: { color: colors.muted, fontSize: layout.type.caption },
  });
