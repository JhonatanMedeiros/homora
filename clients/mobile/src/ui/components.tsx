import { layout, type ButtonVariant, type NativeColors } from '@homora/design-tokens';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useStyles, useTheme } from './theme';

/** Same named variants as the web Button; native controls keep a 48dp touch target. */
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
  const filled = variant === 'default' || variant === 'destructive';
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
          filled && styles.filledLabel,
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

/** One choice among a few, always visible. */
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
            style={[styles.choice, chosen && styles.chosen]}
          >
            <Text style={[styles.choiceLabel, chosen && styles.chosenLabel]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const makeStyles = (colors: NativeColors) =>
  StyleSheet.create({
    button: {
      minHeight: layout.control.touch,
      paddingHorizontal: layout.spacing.lg,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: layout.radius.lg,
      borderWidth: 1,
    },
    default: { backgroundColor: colors.ember, borderColor: colors.ember },
    destructive: { backgroundColor: colors.down, borderColor: colors.down },
    outline: { backgroundColor: colors.card, borderColor: colors.border },
    secondary: { backgroundColor: colors.border, borderColor: colors.border },
    ghost: { backgroundColor: 'transparent', borderColor: 'transparent' },
    link: { backgroundColor: 'transparent', borderColor: 'transparent' },
    dim: { opacity: 0.6 },
    label: { color: colors.ink, fontSize: layout.type.body, fontWeight: '600' },
    filledLabel: { color: colors.onEmber },
    // The background color contrasts with the red of both themes.
    destructiveLabel: { color: colors.background },
    linkLabel: { color: colors.ember, textDecorationLine: 'underline' },
    input: {
      minHeight: layout.control.touch,
      paddingHorizontal: layout.spacing.md,
      borderRadius: layout.radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
      color: colors.ink,
      fontSize: layout.type.body,
    },
    choices: { flexDirection: 'row', flexWrap: 'wrap', gap: layout.spacing.sm },
    choice: {
      flexGrow: 1,
      minHeight: layout.control.touch,
      paddingHorizontal: layout.spacing.md,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: layout.radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
    },
    // The border and the weight change too, so the choice does not depend on color.
    chosen: { borderWidth: 2, borderColor: colors.ink },
    choiceLabel: { color: colors.muted, fontSize: layout.type.body },
    chosenLabel: { color: colors.ink, fontWeight: '700' },
  });
