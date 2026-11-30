import { useCallback, useEffect, useState } from 'react';
import { layout } from '@homora/design-tokens';
import { Alert, AppState, RefreshControl, SectionList, StyleSheet, Text, View } from 'react-native';
import { wearSync } from '../modules/wear-sync';
import type { Connection } from './api';
import { formatTime, t } from './i18n';
import { failureKey } from './messages';
import { refresh } from './refresh';
import type { DeviceServiceStatus, DeviceStatus } from '@homora/device-contract';
import { colors, statusColor } from './theme';
import { Button } from './ui';
import { headline, stateText } from './view';

const POLL_MS = 30_000;

function ServiceRow({ service }: { service: DeviceServiceStatus }) {
  const unknown = service.status === 'unknown';
  return (
    <View
      accessible
      style={[styles.row, service.status === 'unavailable' && { borderColor: colors.down }]}
    >
      <View
        style={[
          styles.light,
          unknown
            ? { borderWidth: 1.5, borderColor: colors.muted }
            : { backgroundColor: statusColor[service.status] },
        ]}
      />
      <Text numberOfLines={1} style={styles.name}>
        {service.name}
      </Text>
      <Text style={[styles.state, { color: statusColor[service.status] }]}>
        {stateText(service, t, formatTime)}
      </Text>
      {service.latencyMs === null ? null : (
        <Text style={styles.latency}>{`${service.latencyMs} ms`}</Text>
      )}
    </View>
  );
}

export function StatusScreen({
  connection,
  onDisconnect,
}: {
  connection: Connection;
  onDisconnect: () => void;
}) {
  const [status, setStatus] = useState<DeviceStatus | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const result = await refresh(connection);
    if (result.ok) setStatus(result.status);
    // A refused token no longer gives access to what was read with it.
    else if (result.failure === 'unauthorized') setStatus(null);
    setError(result.ok ? '' : t(failureKey[result.failure]));
  }, [connection]);

  useEffect(() => {
    // Polls only while the app is on screen; the background task covers the widgets.
    const tick = () => {
      if (AppState.currentState === 'active') void load();
    };
    void load();
    const timer = setInterval(tick, POLL_MS);
    const subscription = AppState.addEventListener('change', tick);
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [load]);

  async function sendToWatch() {
    try {
      await wearSync?.send(connection.url, connection.token);
      setNotice(t('sentToWatch'));
    } catch {
      setNotice(t('watchFailed'));
    }
  }

  const confirmDisconnect = () =>
    Alert.alert(t('disconnectTitle'), t('disconnectHint'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('disconnect'), style: 'destructive', onPress: onDisconnect },
    ]);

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
          onRefresh={async () => {
            setRefreshing(true);
            await load();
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
          <Button variant="outline" label={t('refresh')} onPress={() => void load()} />
          {wearSync ? (
            <Button variant="outline" label={t('sendToWatch')} onPress={() => void sendToWatch()} />
          ) : null}
          {notice ? (
            <Text accessibilityLiveRegion="polite" style={styles.muted}>
              {notice}
            </Text>
          ) : null}
          <Button variant="outline" label={t('disconnect')} onPress={confirmDisconnect} />
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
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
