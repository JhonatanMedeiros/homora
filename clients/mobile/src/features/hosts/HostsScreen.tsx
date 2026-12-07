import { layout, type NativeColors } from '@homora/design-tokens';
import type { DeviceSourceProblem, DeviceWorkload } from '@homora/device-contract';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { formatTime, t } from '../../i18n/i18n';
import { failureKey, type MessageKey } from '../../i18n/messages';
import { Button } from '../../ui/components';
import { useStyles, useTheme } from '../../ui/theme';
import { HostCard } from './HostCard';
import { useHosts } from './useHosts';

const PROBLEMS: Record<DeviceSourceProblem['condition'], MessageKey> = {
  unavailable: 'sourceUnavailable',
  stale: 'sourceStale',
  waiting: 'sourceWaiting',
};

/** The Docker of the Homora server travels without a name. */
const sourceName = (name: string) => name || t('thisServer');

function keyedAttention(items: readonly DeviceWorkload[]) {
  const seen = new Map<string, number>();
  return items.map((item) => {
    const base = `${item.source}\n${item.name}\n${item.state}`;
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    return { item, key: count === 1 ? base : `${base}#${count}` };
  });
}

export function HostsScreen() {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const { status, supported, value, failure, retry, refreshing, pull } = useHosts();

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
        {t('hosts')}
      </Text>
      {failure ? (
        <View style={styles.section}>
          <Text accessibilityLiveRegion="polite" style={styles.error}>
            {t(failure === 'not-found' ? 'hostsUnavailable' : failureKey[failure])}
            {value ? ` ${t('stale', { time: formatTime(value.generatedAt) })}` : ''}
          </Text>
          <Button variant="outline" label={t('refresh')} onPress={retry} />
        </View>
      ) : null}
      {status && !supported ? (
        <Text style={styles.muted}>{t('hostsUnavailable')}</Text>
      ) : value ? (
        <>
          {value.problems.map(({ name, kind, condition }) => (
            <Text key={`${kind}:${name}`} style={styles.warning}>
              {t(PROBLEMS[condition], { name: sourceName(name) })}
            </Text>
          ))}
          {value.hosts.map((host) => (
            <HostCard host={host} key={`${host.source}:${host.name}`} />
          ))}
          <View style={styles.section}>
            <Text accessibilityRole="header" style={styles.heading}>
              {t('needsAttentionTitle')}
            </Text>
            {keyedAttention(value.attention).map(({ item: { name, source, state }, key }) => (
              <View accessible key={key} style={styles.card}>
                <View style={styles.row}>
                  <Text style={styles.name}>{name}</Text>
                  <Text style={styles.error}>{t(state)}</Text>
                </View>
                <Text style={styles.muted}>{sourceName(source)}</Text>
              </View>
            ))}
            {value.attention.length === 0 ? (
              // With a source unread, "nothing" is not "all is well".
              <Text style={styles.muted}>
                {t(value.problems.length > 0 ? 'nothingReadable' : 'nothingNeedsAttention')}
              </Text>
            ) : null}
          </View>
          {value.truncated ? <Text style={styles.muted}>{t('hostsTruncated')}</Text> : null}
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
    card: {
      gap: layout.spacing.sm,
      padding: layout.spacing.md,
      borderRadius: layout.radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    alarm: { borderColor: colors.down },
    row: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      gap: layout.spacing.sm,
    },
    name: { color: colors.ink, fontSize: 15, fontWeight: '500', flexShrink: 1 },
    meter: { gap: 4 },
    track: { height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: 'hidden' },
    fill: { height: 6, backgroundColor: colors.ember },
    high: { backgroundColor: colors.warn },
    muted: { color: colors.muted, fontSize: 13 },
    warning: { color: colors.warn, fontSize: 13 },
    error: { color: colors.down, fontSize: 13 },
  });
