import { layout, type MobileColors } from '@homora/design-tokens';
import { Pressable, StyleSheet } from 'react-native';
import { t } from '../i18n/i18n';
import { BackIcon } from './icons';
import { useStyles, useTheme } from './theme';

/** The round way back of the detail screens. */
export function BackButton({ onPress }: { onPress: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  return (
    <Pressable
      accessibilityLabel={t('back')}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.circle, pressed && styles.pressed]}
    >
      <BackIcon color={colors.ink} size={21} />
    </Pressable>
  );
}

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    circle: {
      width: layout.control.touch,
      height: layout.control.touch,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: layout.radius.pill,
      backgroundColor: colors.card,
    },
    pressed: { opacity: 0.65 },
  });
