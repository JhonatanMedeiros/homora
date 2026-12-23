import { layout, type ButtonVariant, type MobileColors } from '@homora/design-tokens';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useStyles, useTheme } from './theme';

/** Same named variants as the web Button; tactile pill geometry with a 48dp touch target. */
export function Button({
  label,
  onPress,
  variant = 'default',
  disabled = false,
  accessibilityLabel,
}: {
  label: string;
  /** What a screen reader says, when the words on the button are not enough on their own. */
  accessibilityLabel?: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
}) {
  const styles = useStyles(makeStyles);
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, styles[variant], (pressed || disabled) && styles.dim]}
    >
      <Text
        style={[
          styles.label,
          variant === 'default' && styles.defaultLabel,
          variant === 'destructive' && styles.destructiveLabel,
          variant === 'link' && styles.linkLabel,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function Input(props: TextInputProps) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  return (
    <TextInput placeholderTextColor={colors.muted} {...props} style={[styles.input, props.style]} />
  );
}

/** One choice among a few, rendered as tactile pill chips. */
export function Choices<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const styles = useStyles(makeStyles);
  return (
    <View accessibilityLabel={label} accessibilityRole="radiogroup" style={styles.choices}>
      {options.map((option) => {
        const chosen = option.value === value;
        return (
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ checked: chosen }}
            key={option.value}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [styles.choice, chosen && styles.chosen, pressed && styles.dim]}
          >
            <Text style={[styles.choiceLabel, chosen && styles.chosenLabel]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    button: {
      minHeight: layout.control.touch,
      paddingHorizontal: 20,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: layout.radius.pill,
    },
    default: { backgroundColor: colors.cta },
    destructive: { backgroundColor: colors.down },
    outline: { backgroundColor: colors.surface },
    secondary: { backgroundColor: colors.cardSoft },
    ghost: { backgroundColor: 'transparent' },
    link: { backgroundColor: 'transparent' },
    dim: { opacity: 0.65 },
    label: {
      color: colors.ink,
      fontSize: 15,
      fontFamily: layout.font.nativeDisplay,
    },
    defaultLabel: { color: colors.ctaInk },
    destructiveLabel: { color: colors.heroInk },
    linkLabel: { color: colors.emberText, textDecorationLine: 'underline' },
    input: {
      minHeight: layout.control.touch,
      paddingHorizontal: layout.spacing.lg,
      borderRadius: layout.radius.pill,
      backgroundColor: colors.card,
      color: colors.ink,
      fontSize: layout.type.body,
      fontFamily: layout.font.nativeSansMedium,
    },
    choices: { flexDirection: 'row', flexWrap: 'wrap', gap: layout.spacing.sm },
    choice: {
      flexGrow: 1,
      minHeight: 44,
      paddingHorizontal: layout.spacing.md,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: layout.radius.pill,
      backgroundColor: colors.surface,
    },
    chosen: { backgroundColor: colors.cta },
    choiceLabel: {
      color: colors.muted,
      fontSize: 13,
      fontFamily: layout.font.nativeSansSemiBold,
    },
    chosenLabel: {
      color: colors.ctaInk,
      fontFamily: layout.font.nativeDisplay,
    },
  });
