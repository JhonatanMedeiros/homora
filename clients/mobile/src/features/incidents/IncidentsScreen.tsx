import { layout, type NativeColors } from '@homora/design-tokens';
import type { DeviceTimelineIncident } from '@homora/device-contract';
import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { fetchIncidents } from '../../data/api';
import { useServer } from '../../data/ServerProvider';
import { useDeviceAnswer } from '../../data/useDeviceAnswer';
import { formatDay, formatTime, t } from '../../i18n/i18n';
import { failureKey } from '../../i18n/messages';
import { Button } from '../../ui/components';
import { useStyles, useTheme } from '../../ui/theme';
import { duration } from '../services/detail-view';
import { timeline } from './timeline';

function Section({ title, children }: { title: string; children: ReactNode }) {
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
function Entry({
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

function Outage({ incident }: { incident: DeviceTimelineIncident }) {
  const { serviceId, serviceName, startedAt, endedAt } = incident;
  return (
    <Entry
      detail={
        endedAt === null
          ? t('downSince', { time: formatTime(startedAt) })
          : `${formatTime(startedAt)} · ${duration(Date.parse(endedAt) - Date.parse(startedAt), t)}`
      }
      name={serviceName}
      serviceId={serviceId}
      tone={endedAt === null ? 'open' : 'past'}
    />
  );
}

export function IncidentsScreen() {
  const { status, refresh } = useServer();
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const [refreshing, setRefreshing] = useState(false);
  const supported = status?.features.includes('incidents') ?? false;
  const { value, failure, retry } = useDeviceAnswer('incidents', supported ? fetchIncidents : null);
  const view = value ? timeline(value) : null;
  const empty =
    view && view.open.length + view.days.length + view.current.length + view.scheduled.length === 0;

  async function pull() {
    setRefreshing(true);
    retry();
    await refresh();
    setRefreshing(false);
  }

  return (
    <ScrollView
      contentContainerStyle={styles.screen}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColor={colors.ember}
          colors={[colors.ember]}
          progressBackgroundColor={colors.card}
          onRefresh={pull}
        />
      }
    >
      <Text accessibilityRole="header" style={styles.title}>
        {t('incidentsTitle')}
      </Text>
      {failure ? (
        <View style={styles.section}>
          <Text accessibilityLiveRegion="polite" style={styles.error}>
            {t(failure === 'not-found' ? 'incidentsUnavailable' : failureKey[failure])}
            {value ? ` ${t('stale', { time: formatTime(value.generatedAt) })}` : ''}
          </Text>
          <Button variant="outline" label={t('refresh')} onPress={retry} />
        </View>
      ) : null}
      {status && !supported ? (
        <Text style={styles.muted}>{t('incidentsUnavailable')}</Text>
      ) : view && value ? (
        <>
          {view.open.length > 0 ? (
            <Section title={t('openOutages')}>
              {view.open.map((incident) => (
                <Outage incident={incident} key={incident.id} />
              ))}
            </Section>
          ) : null}
          {view.current.length > 0 ? (
            <Section title={t('maintenanceNow')}>
              {view.current.map((item) => (
                <Entry
                  detail={t('until', { time: formatTime(item.endsAt) })}
                  key={item.id}
                  name={item.serviceName}
                  serviceId={item.serviceId}
                  tone="maintenance"
                />
              ))}
            </Section>
          ) : null}
          {view.scheduled.length > 0 ? (
            <Section title={t('maintenanceNext')}>
              {view.scheduled.map((item) => (
                <Entry
                  detail={`${formatTime(item.startsAt)} – ${formatTime(item.endsAt)}`}
                  key={item.id}
                  name={item.serviceName}
                  serviceId={item.serviceId}
                  tone="maintenance"
                />
              ))}
            </Section>
          ) : null}
          {view.days.map(({ day, incidents }) => (
            <Section key={day} title={formatDay(day)}>
              {incidents.map((incident) => (
                <Outage incident={incident} key={incident.id} />
              ))}
            </Section>
          ))}
          {empty ? (
            <Text style={styles.muted}>{t('nothingHappened', { days: value.days })}</Text>
          ) : null}
          {value.truncated ? <Text style={styles.muted}>{t('truncated')}</Text> : null}
        </>
      ) : failure ? null : (
        <Text style={styles.muted}>{t('loading')}</Text>
      )}
    </ScrollView>
  );
}

const makeStyles = (colors: NativeColors) =>
  StyleSheet.create({
    screen: { padding: layout.spacing.lg, gap: layout.spacing.lg },
    title: { color: colors.ink, fontSize: layout.type.title, fontWeight: '600' },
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
    muted: { color: colors.muted, fontSize: 14 },
    error: { color: colors.down, fontSize: 14 },
  });
