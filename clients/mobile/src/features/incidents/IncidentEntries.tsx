import { layout, type NativeColors } from '@homora/design-tokens';
import type { DeviceTimelineIncident } from '@homora/device-contract';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatTime, t } from '../../i18n/i18n';
import { useStyles, useTheme } from '../../ui/theme';
import { duration } from '../services/detail-view';

export function Section({ title, children }: { title: string; children: ReactNode }) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.heading}>
        {title}
      </Text>
      {children}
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
  const color = { open: colors.down, maintenance: colors.warn, past: colors.muted }[tone];
  return (
    <Pressable
      accessibilityLabel={`${name}, ${detail}`}
      accessibilityRole="button"
      onPress={() => router.push(`/service/${serviceId}`)}
      style={({ pressed }) => [
        styles.entry,
        tone === 'open' && { borderColor: colors.down },
        pressed && styles.pressed,
      ]}
    >
      <Text style={styles.name}>{name}</Text>
      <Text style={[styles.detail, { color }]}>{detail}</Text>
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

const makeStyles = (colors: NativeColors) =>
  StyleSheet.create({
    section: { gap: layout.spacing.sm },
    heading: { color: colors.muted, fontSize: layout.type.body, fontWeight: '500' },
    entry: {
      gap: 2,
      minHeight: layout.control.touch,
      padding: layout.spacing.md,
      borderRadius: layout.radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    pressed: { opacity: 0.6 },
    name: { color: colors.ink, fontSize: 15, fontWeight: '500' },
    detail: { fontSize: 13 },
  });
