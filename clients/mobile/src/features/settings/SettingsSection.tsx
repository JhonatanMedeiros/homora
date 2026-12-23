import { layout, type MobileColors } from '@homora/design-tokens';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useStyles } from '../../ui/theme';

/** A titled card of settings. */
export function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.heading}>
        {title}
      </Text>
      <View style={styles.card}>{children}</View>
    </View>
  );
}

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    section: { gap: layout.spacing.sm },
    heading: {
      color: colors.muted,
      fontSize: 13,
      fontFamily: layout.font.nativeDisplay,
    },
    card: {
      gap: layout.spacing.md,
      padding: layout.spacing.lg,
      borderRadius: layout.radius.card,
      backgroundColor: colors.card,
    },
  });
