import { layout, type MobileColors } from '@homora/design-tokens';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatTime, t } from '../../i18n/i18n';
import { BrandMark, RefreshIcon } from '../../ui/icons';
import { useStyles, useTheme } from '../../ui/theme';
import { greeting } from './view';

/** A greeting for the hour, when the answer is from, and the refresh button. */
export function HomeTitle({
  generatedAt,
  onRefresh,
}: {
  /** When the answer shown was made, if there is one. */
  generatedAt: string | null;
  onRefresh: () => void;
}) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  // The hour the screen opened; a greeting needs no live clock.
  const [hour] = useState(() => new Date().getHours());
  return (
    <View style={styles.top}>
      <View style={styles.heading}>
        <View style={styles.eyebrowRow}>
          <BrandMark color={colors.ink} accent={colors.ember} size={15} />
          <Text numberOfLines={1} style={styles.eyebrow}>
            {generatedAt
              ? `${t('appName')} · ${t('updated', { time: formatTime(generatedAt) })}`
              : t('appName')}
          </Text>
        </View>
        <Text accessibilityRole="header" style={styles.title}>
          {greeting(hour, t)}
        </Text>
      </View>
      <Pressable
        accessibilityLabel={t('refresh')}
        accessibilityRole="button"
        onPress={onRefresh}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      >
        <RefreshIcon color={colors.ink} size={20} />
      </Pressable>
    </View>
  );
}

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    top: { flexDirection: 'row', alignItems: 'center', gap: layout.spacing.sm },
    heading: { flex: 1, gap: 2 },
    eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    eyebrow: {
      flexShrink: 1,
      color: colors.muted,
      fontSize: layout.type.caption,
      fontFamily: layout.font.nativeSansSemiBold,
    },
    title: {
      color: colors.ink,
      fontSize: layout.type.display,
      fontFamily: layout.font.nativeDisplayBlack,
      letterSpacing: -0.6,
    },
    button: {
      width: layout.control.touch,
      height: layout.control.touch,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: layout.radius.pill,
      backgroundColor: colors.card,
    },
    pressed: { opacity: 0.65 },
  });
