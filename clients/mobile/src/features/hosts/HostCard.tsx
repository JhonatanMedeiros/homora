import { layout, type NativeColors } from '@homora/design-tokens';
import type { DeviceHost } from '@homora/device-contract';
import { StyleSheet, Text, View } from 'react-native';
import { locale, t } from '../../i18n/i18n';
import type { MessageKey } from '../../i18n/messages';
import { useStyles } from '../../ui/theme';
import { meters, size, type Meter } from './meters';

const METER_LABELS: Record<Meter['kind'], MessageKey> = {
  cpu: 'cpu',
  memory: 'memory',
  disk: 'disk',
};

/** One host: its state and how full its processor, memory and disk are. */
export function HostCard({ host }: { host: DeviceHost }) {
  const styles = useStyles(makeStyles);
  const rows = meters(host);
  return (
    <View style={[styles.card, host.status === 'offline' && styles.alarm]}>
      <View accessible style={styles.row}>
        <Text style={styles.name}>{host.name}</Text>
        <Text style={host.status === 'offline' ? styles.error : styles.muted}>
          {`${t(host.status === 'online' ? 'online' : host.status === 'offline' ? 'offline' : 'unknown')} · ${host.source}`}
        </Text>
      </View>
      {rows.map(({ kind, percent, high, usage }) => {
        const amount = usage
          ? t('usedOf', { used: size(usage.used, locale), total: size(usage.total, locale) })
          : `${percent}%`;
        return (
          <View
            accessible
            accessibilityLabel={`${t(METER_LABELS[kind])}: ${amount}${high ? `, ${t('highUse')}` : ''}`}
            key={kind}
            style={styles.meter}
          >
            <View style={styles.row}>
              <Text style={styles.muted}>{t(METER_LABELS[kind])}</Text>
              <Text style={high ? styles.warning : styles.muted}>
                {high ? `${amount} · ${t('highUse')}` : amount}
              </Text>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, high && styles.high, { width: `${percent}%` }]} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const makeStyles = (colors: NativeColors) =>
  StyleSheet.create({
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
