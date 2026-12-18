import { layout, type NativeColors } from '@homora/design-tokens';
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

const makeStyles = (colors: NativeColors) =>
  StyleSheet.create({
    section: { gap: layout.spacing.sm },
    heading: { color: colors.muted, fontSize: layout.type.caption, fontWeight: '600' },
    card: {
      gap: layout.spacing.md,
      padding: layout.spacing.lg,
      borderRadius: layout.radius.xxl,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
  });
