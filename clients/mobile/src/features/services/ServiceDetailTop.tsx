import { layout, type NativeColors } from '@homora/design-tokens';
import { Pressable, StyleSheet, Text, View } from 'react-native';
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
        style={styles.square}
      >
        <BackIcon color={colors.ink} size={22} />
      </Pressable>
      {name === null ? null : (
        <Pressable
          accessibilityLabel={t(favorite ? 'removeFavorite' : 'addFavorite', { name })}
          accessibilityRole="button"
          accessibilityState={{ selected: favorite }}
          onPress={onToggleFavorite}
          style={[styles.favorite, favorite && styles.chosen]}
        >
          <StarIcon color={favorite ? colors.ember : colors.muted} filled={favorite} size={18} />
          <Text style={styles.text}>{t('favorite')}</Text>
        </Pressable>
      )}
    </View>
  );
}

const makeStyles = (colors: NativeColors) =>
  StyleSheet.create({
    top: { flexDirection: 'row', justifyContent: 'space-between', gap: layout.spacing.sm },
    square: {
      width: layout.control.touch,
      height: layout.control.touch,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: layout.radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    favorite: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: layout.spacing.sm,
      minHeight: layout.control.touch,
      paddingHorizontal: layout.spacing.md,
      borderRadius: layout.radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    chosen: { borderColor: colors.ember },
    text: { color: colors.ink, fontSize: layout.type.body },
  });
