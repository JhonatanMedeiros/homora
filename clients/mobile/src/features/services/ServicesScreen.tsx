import { layout, type NativeColors } from '@homora/design-tokens';
import type { DeviceServiceStatus } from '@homora/device-contract';
import { useState } from 'react';
import { RefreshControl, SectionList, StyleSheet, Text, View } from 'react-native';
import { useServer } from '../../data/ServerProvider';
import { formatTime, t } from '../../i18n/i18n';
import { failureKey } from '../../i18n/messages';
import { Button } from '../../ui/components';
import { statusColor } from '../../ui/status-color';
import { useStyles, useTheme } from '../../ui/theme';
import { headline, stateText } from './view';

function ServiceRow({ service }: { service: DeviceServiceStatus }) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const unknown = service.status === 'unknown';
  const color = statusColor(colors, service.status);
  return (
    <View
      accessible
      style={[styles.row, service.status === 'unavailable' && { borderColor: colors.down }]}
    >
      <View
        style={[
          styles.light,
          unknown ? { borderWidth: 1.5, borderColor: colors.muted } : { backgroundColor: color },
        ]}
      />
      <Text numberOfLines={1} style={styles.name}>
        {service.name}
      </Text>
      <Text style={[styles.state, { color }]}>{stateText(service, t, formatTime)}</Text>
      {service.latencyMs === null ? null : (
        <Text style={styles.latency}>{`${service.latencyMs} ms`}</Text>
      )}
    </View>
  );
}

export function ServicesScreen() {
  const { status, failure, refresh } = useServer();
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const [refreshing, setRefreshing] = useState(false);
  const error = failure ? t(failureKey[failure]) : '';

  const services = status?.services ?? [];
  const sections = [
    { title: t('attention'), data: services.filter((item) => item.status !== 'available') },
    { title: t('healthy'), data: services.filter((item) => item.status === 'available') },
  ].filter((section) => section.data.length > 0);

  return (
    <SectionList
      sections={sections}
      keyExtractor={(item) => String(item.id)}
      contentContainerStyle={styles.screen}
      stickySectionHeadersEnabled={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColor={colors.ember}
          colors={[colors.ember]}
          progressBackgroundColor={colors.card}
          onRefresh={async () => {
            setRefreshing(true);
            await refresh();
            setRefreshing(false);
          }}
        />
      }
      renderItem={({ item }) => <ServiceRow service={item} />}
      renderSectionHeader={({ section }) => (
        <Text accessibilityRole="header" style={styles.section}>
          {section.title}
        </Text>
      )}
      ListHeaderComponent={
        <View style={styles.header}>
          <Text accessibilityRole="header" style={styles.title}>
            {t('appName')}
          </Text>
          {error ? (
            <Text accessibilityLiveRegion="polite" style={styles.error}>
              {error}
              {status ? ` ${t('stale', { time: formatTime(status.generatedAt) })}` : ''}
            </Text>
          ) : null}
          {status ? (
            <View style={styles.card}>
              <Text style={styles.headline}>{headline(status, t)}</Text>
              <View style={styles.figures}>
                {(
                  [
                    ['online', status.summary.online, colors.ok],
                    ['offline', status.summary.offline, colors.down],
                    ['unknown', status.summary.unknown, colors.ink],
                  ] as const
                ).map(([key, value, color]) => (
                  <View accessible key={key} style={styles.figure}>
                    <Text style={[styles.number, { color }]}>{value}</Text>
                    <Text style={styles.muted}>{t(key)}</Text>
                  </View>
                ))}
              </View>
              <Text style={styles.muted}>
                {t('updated', { time: formatTime(status.generatedAt) })}
              </Text>
            </View>
          ) : error ? null : (
            <Text style={styles.muted}>{t('loading')}</Text>
          )}
        </View>
      }
      ListFooterComponent={
        <View style={styles.footer}>
          <Button variant="outline" label={t('refresh')} onPress={() => void refresh()} />
        </View>
      }
    />
  );
}

const makeStyles = (colors: NativeColors) =>
  StyleSheet.create({
    screen: { padding: layout.spacing.lg, gap: layout.spacing.sm },
    header: { gap: 12 },
    title: { color: colors.ink, fontSize: layout.type.title, fontWeight: '600' },
    card: {
      gap: 12,
      padding: 16,
      borderRadius: layout.radius.xl,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    headline: { color: colors.ink, fontSize: 18, fontWeight: '600' },
    figures: { flexDirection: 'row', gap: 8 },
    figure: { flex: 1, gap: 2 },
    number: { fontSize: 28, fontFamily: layout.font.nativeMono },
    muted: { color: colors.muted, fontSize: 13 },
    error: { color: colors.down, fontSize: 14 },
    section: { color: colors.muted, fontSize: 14, fontWeight: '500', marginTop: 8 },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      minHeight: layout.control.touch,
      padding: 12,
      borderRadius: layout.radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    light: { width: 10, height: 10, borderRadius: 3 },
    name: { flex: 1, color: colors.ink, fontSize: 15, fontWeight: '500' },
    state: { fontSize: 13 },
    latency: { minWidth: 52, textAlign: 'right', color: colors.muted, fontSize: 12 },
    footer: { gap: 8, marginTop: 16 },
  });
