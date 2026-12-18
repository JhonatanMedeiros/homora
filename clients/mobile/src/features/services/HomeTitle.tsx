import { layout, type NativeColors } from '@homora/design-tokens';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatTime, t } from '../../i18n/i18n';
import { RefreshIcon } from '../../ui/icons';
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
        <Text style={styles.eyebrow}>
          {generatedAt
            ? `${t('appName')} · ${t('updated', { time: formatTime(generatedAt) })}`
            : t('appName')}
        </Text>
        <Text accessibilityRole="header" style={styles.title}>
          {greeting(hour, t)}
        </Text>
      </View>
      <Pressable
        accessibilityLabel={t('refresh')}
        accessibilityRole="button"
        onPress={onRefresh}
        style={styles.button}
      >
        <RefreshIcon color={colors.ink} size={22} />
      </Pressable>
    </View>
  );
}

const makeStyles = (colors: NativeColors) =>
  StyleSheet.create({
    top: { flexDirection: 'row', alignItems: 'center', gap: layout.spacing.sm },
    heading: { flex: 1 },
    eyebrow: { color: colors.muted, fontSize: layout.type.caption },
    title: {
      color: colors.ink,
      fontSize: layout.type.display,
      fontWeight: '600',
      letterSpacing: -0.5,
    },
    button: {
      width: layout.control.touch,
      height: layout.control.touch,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: layout.radius.xl,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
  });
