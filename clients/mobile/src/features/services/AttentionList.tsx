import { layout, type NativeColors } from '@homora/design-tokens';
import type { DeviceServiceStatus } from '@homora/device-contract';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatTime, t } from '../../i18n/i18n';
import { ChevronIcon } from '../../ui/icons';
import { serviceTone, TONE_WORDS, toneColors } from '../../ui/status-color';
import { StatusPill } from '../../ui/StatusPill';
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
              { backgroundColor: background, borderColor: color },
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.names}>
              <Text numberOfLines={1} style={styles.name}>
                {service.name}
              </Text>
              <Text numberOfLines={1} style={styles.detail}>
                {state}
              </Text>
            </View>
            <StatusPill tone={tone} label={t(TONE_WORDS[tone])} />
            <ChevronIcon color={colors.muted} size={18} />
          </Pressable>
        );
      })}
    </View>
  );
}

const makeStyles = (colors: NativeColors) =>
  StyleSheet.create({
    section: { gap: layout.spacing.sm },
    top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    heading: { color: colors.muted, fontSize: layout.type.caption, fontWeight: '600' },
    more: { minHeight: layout.control.touch, justifyContent: 'center' },
    link: { color: colors.emberText, fontSize: 13, fontWeight: '600' },
    item: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: layout.spacing.sm,
      minHeight: 56,
      paddingHorizontal: layout.spacing.md,
      paddingVertical: layout.spacing.sm,
      borderRadius: layout.radius.xl,
      borderWidth: 1,
    },
    pressed: { opacity: 0.6 },
    names: { flex: 1, gap: 2 },
    name: { color: colors.ink, fontSize: 15, fontWeight: '500' },
    detail: { color: colors.muted, fontSize: layout.type.caption },
  });
