import { layout, type MobileColors } from '@homora/design-tokens';
import type { DeviceNetworkLink } from '@homora/device-contract';
import { StyleSheet, Text, View } from 'react-native';
import { formatTime, t } from '../../i18n/i18n';
import { StatusPill } from '../../ui/StatusPill';
import { useStyles } from '../../ui/theme';
import { NETWORK_KIND_LABELS, networkState } from './summary';

/** One kind of reference: its state, how many answer and when they were checked. */
export function NetworkLinkRow({ link, cached }: { link: DeviceNetworkLink; cached: boolean }) {
  const styles = useStyles(makeStyles);
  const { tone, word } = networkState(link, cached);
  const lines = [
    t('networkAnswering', { answering: link.answering, total: link.total }),
    link.checkedAt
      ? t('networkChecked', { time: formatTime(link.checkedAt) })
      : t('networkNeverChecked'),
    !cached && link.downSince ? t('networkDownSince', { time: formatTime(link.downSince) }) : null,
  ];
  return (
    <View style={styles.row}>
      <View style={styles.top}>
        <Text style={styles.name}>{t(NETWORK_KIND_LABELS[link.kind])}</Text>
        <StatusPill tone={tone} label={t(word)} />
      </View>
      {lines.map((line) =>
        line ? (
          <Text key={line} style={styles.muted}>
            {line}
          </Text>
        ) : null,
      )}
    </View>
  );
}

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    row: { gap: 3 },
    // Large text wraps the state under the name instead of cutting either.
    top: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: layout.spacing.sm,
    },
    name: {
      flexShrink: 1,
      color: colors.ink,
      fontSize: 14,
      fontFamily: layout.font.nativeSansSemiBold,
    },
    muted: { color: colors.muted, fontSize: 12.5, fontFamily: layout.font.nativeSansMedium },
  });
