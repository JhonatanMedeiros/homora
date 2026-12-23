import { layout, type MobileColors } from '@homora/design-tokens';
import type { DeviceHost } from '@homora/device-contract';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Text as SvgText } from 'react-native-svg';
import { locale, t } from '../../i18n/i18n';
import type { MessageKey } from '../../i18n/messages';
import { AlertIcon } from '../../ui/icons';
import { StatusPill } from '../../ui/StatusPill';
import type { Tone } from '../../ui/status-color';
import { useStyles, useTheme } from '../../ui/theme';
import { meters, size, type Meter } from './meters';

const METER_LABELS: Record<Meter['kind'], MessageKey> = {
  cpu: 'cpu',
  memory: 'memory',
  disk: 'disk',
};

const HOST_TONES: Record<DeviceHost['status'], Tone> = {
  online: 'up',
  offline: 'down',
  unknown: 'unknown',
};

const RING = 66;
const STROKE = 7;
const RADIUS = (RING - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** How full one meter is, as a ring with the percent inside. */
function UsageRing({ percent, high }: Pick<Meter, 'percent' | 'high'>) {
  const { colors } = useTheme();
  return (
    <Svg width={RING} height={RING} viewBox={`0 0 ${RING} ${RING}`}>
      <Circle
        cx={RING / 2}
        cy={RING / 2}
        r={RADIUS}
        fill="none"
        stroke={colors.surface}
        strokeWidth={STROKE}
      />
      <Circle
        cx={RING / 2}
        cy={RING / 2}
        r={RADIUS}
        fill="none"
        stroke={high ? colors.warn : colors.ember}
        strokeWidth={STROKE}
        strokeLinecap="round"
        strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
        strokeDashoffset={CIRCUMFERENCE * (1 - percent / 100)}
        // Starts at the top, like a clock.
        transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
      />
      <SvgText
        x={RING / 2}
        y={RING / 2 + 5}
        fill={colors.ink}
        fontFamily={layout.font.nativeDisplayBlack}
        fontSize={15}
        textAnchor="middle"
      >
        {`${percent}%`}
      </SvgText>
    </Svg>
  );
}

/** One host: its state and how full its processor, memory and disk are. */
export function HostCard({ host }: { host: DeviceHost }) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const rows = meters(host);
  const tone = HOST_TONES[host.status];
  return (
    <View style={[styles.card, host.status === 'offline' && styles.alarm]}>
      <View accessible style={styles.top}>
        <View style={styles.names}>
          <Text style={styles.name}>{host.name}</Text>
          <Text style={styles.muted}>{host.source}</Text>
        </View>
        <StatusPill tone={tone} label={t(host.status)} />
      </View>
      {rows.length > 0 ? (
        <View style={styles.rings}>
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
                <UsageRing percent={percent} high={high} />
                <View style={styles.label}>
                  {high ? <AlertIcon color={colors.warn} size={12} /> : null}
                  <Text style={high ? styles.warning : styles.labelText}>
                    {t(METER_LABELS[kind])}
                  </Text>
                </View>
                {usage ? (
                  <Text numberOfLines={1} style={styles.amount}>
                    {amount}
                  </Text>
                ) : null}
              </View>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    card: {
      gap: 14,
      padding: layout.spacing.lg,
      borderRadius: layout.radius.card,
      backgroundColor: colors.card,
    },
    alarm: { backgroundColor: colors.downSoft },
    top: { flexDirection: 'row', alignItems: 'center', gap: layout.spacing.sm },
    names: { flex: 1, gap: 2 },
    name: {
      color: colors.ink,
      fontSize: 17,
      fontFamily: layout.font.nativeDisplayBlack,
      letterSpacing: -0.2,
    },
    rings: { flexDirection: 'row', flexWrap: 'wrap', gap: layout.spacing.sm },
    meter: {
      flexGrow: 1,
      flexBasis: 90,
      alignItems: 'center',
      gap: 5,
      paddingVertical: 12,
      paddingHorizontal: 6,
      borderRadius: 18,
      backgroundColor: colors.cardSoft,
    },
    label: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    labelText: {
      color: colors.ink,
      fontSize: layout.type.caption,
      fontFamily: layout.font.nativeSansBold,
    },
    warning: {
      color: colors.warn,
      fontSize: layout.type.caption,
      fontFamily: layout.font.nativeSansBold,
    },
    amount: {
      color: colors.muted,
      fontSize: 10.5,
      fontFamily: layout.font.nativeMono,
      maxWidth: 100,
    },
    muted: {
      color: colors.muted,
      fontSize: layout.type.caption,
      fontFamily: layout.font.nativeSansMedium,
    },
  });
