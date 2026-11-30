import { layout, type ButtonVariant } from '@homora/design-tokens';
import { Pressable, StyleSheet, Text, TextInput, type TextInputProps } from 'react-native';
import { colors } from './theme';

/** Same named variants as the web Button; native controls keep a 48dp touch target. */
export function Button({
  label,
  onPress,
  variant = 'default',
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
}) {
  const filled = variant === 'default' || variant === 'destructive';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, styles[variant], (pressed || disabled) && styles.dim]}
    >
      <Text
        style={[styles.label, filled && styles.filledLabel, variant === 'link' && styles.linkLabel]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function Input(props: TextInputProps) {
  return (
    <TextInput placeholderTextColor={colors.muted} {...props} style={[styles.input, props.style]} />
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: layout.control.touch,
    paddingHorizontal: layout.spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: layout.radius.md,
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
  linkLabel: { color: colors.ember, textDecorationLine: 'underline' },
  input: {
    minHeight: layout.control.touch,
    paddingHorizontal: layout.spacing.md,
    borderRadius: layout.radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    color: colors.ink,
    fontSize: layout.type.body,
  },
});
