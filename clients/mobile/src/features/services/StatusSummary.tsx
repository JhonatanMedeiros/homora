import { layout, type MobileColors } from '@homora/design-tokens';
import type { DeviceStatus } from '@homora/device-contract';
import { StyleSheet, Text, View } from 'react-native';
import { formatTime, t } from '../../i18n/i18n';
import { ToneMark } from '../../ui/StatusPill';
import { useStyles } from '../../ui/theme';
import { NetworkCard } from '../network/NetworkCard';
import { CapacitySummary } from './CapacitySummary';
import { cardGroups } from './cards';
import { headline } from './view';
import { WindowStrip } from './WindowStrip';

const NONE: ReadonlySet<number> = new Set();

// Bright status accents tuned for high contrast on the dark hero anchor card.
const HERO_OK = '#5dd68f';
const HERO_DOWN = '#ff6b68';
const HERO_WARN = '#f3cd52';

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
  const styles = useStyles(makeStyles);
  const { online, offline, unknown, degraded, total } = status.summary;
  const figures: readonly (readonly [
    'online' | 'offline' | 'degraded' | 'unknown',
    number,
    Parameters<typeof ToneMark>[0]['tone'],
    string,
  ])[] = [
    ['online', online, 'up', HERO_OK],
    ['offline', offline, 'down', HERO_DOWN],
    // Slow services are also counted as online; the figure appears only when there are any.
    ...(degraded > 0 ? ([['degraded', degraded, 'slow', HERO_WARN]] as const) : []),
    ...(unknown > 0 || degraded === 0
      ? ([['unknown', unknown, 'unknown', '#b4a9a0']] as const)
      : []),
  ];
  // The windows follow the order of the list below.
  const services = cardGroups(status, { query: '', filter: 'all', favorites: NONE }).flatMap(
    (group) => group.services,
  );
  return (
    <>
      <View style={styles.card}>
        <View style={styles.top}>
          <View style={styles.copy}>
            <Text style={styles.headline}>
              {stale
                ? t('headlineAt', {
                    time: formatTime(status.generatedAt),
                    headline: headline(status, t),
                  })
                : headline(status, t)}
            </Text>
          </View>
          {total > 0 ? (
            <View
              accessible
              accessibilityLabel={`${online}/${total} ${t('online')}`}
              style={styles.ratioBox}
            >
              <Text style={styles.ratio}>
                {online}
                <Text style={styles.ratioTotal}>/{total}</Text>
              </Text>
              <Text style={styles.ratioLabel}>{t('online')}</Text>
            </View>
          ) : null}
        </View>
        {services.length > 0 ? <WindowStrip services={services} /> : null}
        <View style={styles.figures}>
          {figures.map(([key, value, tone, color]) => (
            <View accessible key={key} style={styles.figure}>
              <ToneMark tone={tone} color={color} size={11} />
              <Text style={styles.number}>{value}</Text>
              <Text style={styles.label}>{t(key)}</Text>
            </View>
          ))}
        </View>
      </View>
      {status.network ? <NetworkCard data={status.network} cached={stale} /> : null}
      {status.capacity?.items.length ? (
        <CapacitySummary data={status.capacity} generatedAt={status.generatedAt} failed={failed} />
      ) : null}
    </>
  );
}

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    card: {
      gap: 14,
      padding: 18,
      borderRadius: layout.radius.card,
      backgroundColor: colors.hero,
    },
    top: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: layout.spacing.md,
    },
    copy: { flex: 1 },
    headline: {
      color: colors.heroInk,
      fontSize: 20,
      fontFamily: layout.font.nativeDisplayBlack,
      lineHeight: 25,
      letterSpacing: -0.3,
    },
    ratioBox: { alignItems: 'flex-end' },
    ratio: {
      color: colors.ember,
      fontSize: 28,
      fontFamily: layout.font.nativeDisplayBlack,
      lineHeight: 30,
      fontVariant: ['tabular-nums'],
    },
    ratioTotal: {
      color: colors.heroMuted,
      fontSize: 18,
      fontFamily: layout.font.nativeDisplay,
    },
    ratioLabel: {
      color: colors.heroMuted,
      fontSize: 11,
      fontFamily: layout.font.nativeSansSemiBold,
    },
    figures: { flexDirection: 'row', flexWrap: 'wrap', gap: layout.spacing.sm },
    figure: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 11,
      paddingVertical: 6,
      borderRadius: layout.radius.pill,
      backgroundColor: colors.heroPill,
    },
    number: {
      color: colors.heroInk,
      fontSize: 13,
      fontFamily: layout.font.nativeDisplay,
      fontVariant: ['tabular-nums'],
    },
    label: {
      color: colors.heroMuted,
      fontSize: 12,
      fontFamily: layout.font.nativeSansSemiBold,
    },
  });
