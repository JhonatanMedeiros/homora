import { layout, type MobileColors } from '@homora/design-tokens';
import { Pressable, StyleSheet, View } from 'react-native';
import { t } from '../../i18n/i18n';
import { BackIcon, StarIcon } from '../../ui/icons';
import { useStyles, useTheme } from '../../ui/theme';

/** The back button, and for a service that exists the button that stars it. */
export function ServiceDetailTop({
  name,
  favorite,
  onBack,
  onToggleFavorite,
}: {
  /** The service's name, or null when it is not in the list. */
  name: string | null;
  favorite: boolean;
  onBack: () => void;
  onToggleFavorite: () => void;
}) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.top}>
      <Pressable
        accessibilityLabel={t('back')}
        accessibilityRole="button"
        onPress={onBack}
        style={({ pressed }) => [styles.circle, pressed && styles.pressed]}
      >
        <BackIcon color={colors.ink} size={21} />
      </Pressable>
      {name === null ? null : (
        <Pressable
          accessibilityLabel={t(favorite ? 'removeFavorite' : 'addFavorite', { name })}
          accessibilityRole="button"
          accessibilityState={{ selected: favorite }}
          onPress={onToggleFavorite}
          style={({ pressed }) => [
            styles.circle,
            favorite && styles.chosen,
            pressed && styles.pressed,
          ]}
        >
          <StarIcon color={favorite ? colors.ember : colors.muted} filled={favorite} size={20} />
        </Pressable>
      )}
    </View>
  );
}

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    top: { flexDirection: 'row', justifyContent: 'space-between', gap: layout.spacing.sm },
    circle: {
      width: layout.control.touch,
      height: layout.control.touch,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: layout.radius.pill,
      backgroundColor: colors.card,
    },
    chosen: { backgroundColor: colors.emberSoft },
    pressed: { opacity: 0.65 },
  });
