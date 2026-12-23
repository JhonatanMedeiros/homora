import { layout, type MobileColors } from '@homora/design-tokens';
import type { DeviceServiceStatus } from '@homora/device-contract';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatTime, t } from '../../i18n/i18n';
import { ChevronIcon } from '../../ui/icons';
import { serviceTone, toneColors } from '../../ui/status-color';
import { ToneMark } from '../../ui/StatusPill';
import { useStyles, useTheme } from '../../ui/theme';
import { stateText } from './view';

/** How many lines the home gives to problems before pointing to the rest. */
const SHOWN = 3;

/** What is wrong right now, the most serious first, each leading to its service. */
export function AttentionList({
  services,
  stale,
  onSeeAll,
}: {
  /** Already ordered, the most serious first. */
  services: readonly DeviceServiceStatus[];
  stale: boolean;
  onSeeAll: () => void;
}) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const router = useRouter();
  return (
    <View style={styles.section}>
      <View style={styles.top}>
        <Text accessibilityRole="header" style={styles.heading}>
          {t('attention')}
        </Text>
        {services.length > SHOWN ? (
          <Pressable accessibilityRole="button" onPress={onSeeAll} style={styles.more}>
            <Text style={styles.link}>{t('seeAttention', { count: services.length })}</Text>
          </Pressable>
        ) : null}
      </View>
      {services.slice(0, SHOWN).map((service) => {
        const tone = serviceTone(service);
        const { color, background } = toneColors(colors, tone);
        const state = stateText(service, t, formatTime, stale);
        return (
          <Pressable
            accessibilityLabel={`${service.name}, ${state}`}
            accessibilityRole="button"
            key={service.id}
            onPress={() => router.push(`/service/${service.id}`)}
            style={({ pressed }) => [
              styles.item,
              { backgroundColor: background },
              pressed && styles.pressed,
            ]}
          >
            <View style={[styles.badge, { backgroundColor: color }]}>
              <ToneMark tone={tone} color={colors.heroInk} size={15} />
            </View>
            <View style={styles.names}>
              <Text numberOfLines={1} style={styles.name}>
                {service.name}
              </Text>
              <Text numberOfLines={1} style={[styles.detail, { color }]}>
                {state}
              </Text>
            </View>
            <ChevronIcon color={colors.muted} size={18} />
          </Pressable>
        );
      })}
    </View>
  );
}

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    section: { gap: layout.spacing.sm },
    top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    heading: {
      color: colors.muted,
      fontSize: 13,
      fontFamily: layout.font.nativeDisplay,
    },
    more: { minHeight: layout.control.touch, justifyContent: 'center' },
    link: {
      color: colors.emberText,
      fontSize: 13,
      fontFamily: layout.font.nativeSansBold,
    },
    item: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: layout.spacing.md,
      minHeight: 62,
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderRadius: layout.radius.xxl,
    },
    badge: {
      width: 36,
      height: 36,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pressed: { opacity: 0.7 },
    names: { flex: 1, gap: 2 },
    name: {
      color: colors.ink,
      fontSize: 15,
      fontFamily: layout.font.nativeSansBold,
    },
    detail: {
      fontSize: layout.type.caption,
      fontFamily: layout.font.nativeSansSemiBold,
    },
  });
