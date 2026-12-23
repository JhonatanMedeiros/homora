import { layout, type MobileColors } from '@homora/design-tokens';
import type { DeviceTimelineIncident } from '@homora/device-contract';
import { useRouter } from 'expo-router';
import { Children, Fragment, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatTime, t } from '../../i18n/i18n';
import { ChevronIcon } from '../../ui/icons';
import { toneColors, type Tone } from '../../ui/status-color';
import { ToneMark } from '../../ui/StatusPill';
import { useStyles, useTheme } from '../../ui/theme';

/** A past outage is over: it gets the mark of what is back, in a quiet color. */
const TONES: Record<'open' | 'maintenance' | 'past', Tone> = {
  open: 'down',
  maintenance: 'maintenance',
  past: 'up',
};
import { duration } from '../services/detail-view';

export function Section({ title, children }: { title: string; children: ReactNode }) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.heading}>
        {title}
      </Text>
      <View style={styles.card}>
        {Children.toArray(children).map((child, index) => (
          // The child's own key, made unique by toArray.
          <Fragment key={(child as { key?: string }).key ?? index}>
            {index > 0 ? <View style={styles.rule} /> : null}
            {child}
          </Fragment>
        ))}
      </View>
    </View>
  );
}

/** One line of the timeline, which leads to its service. */
export function Entry({
  serviceId,
  name,
  detail,
  tone,
}: {
  serviceId: number;
  name: string;
  detail: string;
  tone: 'open' | 'maintenance' | 'past';
}) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const router = useRouter();
  const { color, background } = toneColors(colors, TONES[tone]);
  const quiet = tone === 'past';
  return (
    <Pressable
      accessibilityLabel={`${name}, ${detail}`}
      accessibilityRole="button"
      onPress={() => router.push(`/service/${serviceId}`)}
      style={({ pressed }) => [styles.entry, pressed && styles.pressed]}
    >
      <View style={[styles.marker, { backgroundColor: quiet ? colors.surface : background }]}>
        <ToneMark tone={TONES[tone]} color={quiet ? colors.muted : color} size={14} />
      </View>
      <View style={styles.names}>
        <Text style={styles.name}>{name}</Text>
        <Text style={[styles.detail, { color: quiet ? colors.muted : color }]}>{detail}</Text>
      </View>
      <ChevronIcon color={colors.muted} size={18} />
    </Pressable>
  );
}

export function Outage({ incident, saved }: { incident: DeviceTimelineIncident; saved: boolean }) {
  const { serviceId, serviceName, startedAt, endedAt } = incident;
  const since = t('downSince', { time: formatTime(startedAt) });
  return (
    <Entry
      detail={
        endedAt === null
          ? saved
            ? t('lastSeen', { state: since })
            : since
          : `${formatTime(startedAt)} · ${duration(Date.parse(endedAt) - Date.parse(startedAt), t)}`
      }
      name={serviceName}
      serviceId={serviceId}
      tone={endedAt === null ? 'open' : 'past'}
    />
  );
}

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    section: { gap: layout.spacing.sm },
    heading: {
      color: colors.muted,
      fontSize: 13,
      fontFamily: layout.font.nativeDisplay,
    },
    card: {
      overflow: 'hidden',
      borderRadius: layout.radius.card,
      backgroundColor: colors.card,
    },
    rule: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 58 },
    entry: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: layout.spacing.md,
      minHeight: 62,
      paddingHorizontal: 14,
      paddingVertical: 10,
    },
    pressed: { opacity: 0.65 },
    marker: {
      width: 34,
      height: 34,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: layout.radius.pill,
    },
    names: { flex: 1, gap: 2 },
    name: {
      color: colors.ink,
      fontSize: 15,
      fontFamily: layout.font.nativeSansBold,
    },
    detail: { fontSize: 12.5, fontFamily: layout.font.nativeSansSemiBold },
  });
