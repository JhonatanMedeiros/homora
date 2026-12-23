import { layout, type MobileColors } from '@homora/design-tokens';
import type { DeviceServiceStatus } from '@homora/device-contract';
import { StyleSheet, Text, View } from 'react-native';
import { AlertIcon, CheckIcon, CrossIcon, QuestionIcon, WrenchIcon } from './icons';
import { serviceTone, toneColors, type Tone } from './status-color';
import { useStyles, useTheme } from './theme';

const MARKS = {
  up: CheckIcon,
  slow: AlertIcon,
  down: CrossIcon,
  unknown: QuestionIcon,
  maintenance: WrenchIcon,
} as const;

/** The mark of a tone, drawn beside or instead of its color. */
export function ToneMark({ tone, color, size }: { tone: Tone; color: string; size: number }) {
  const Mark = MARKS[tone];
  return <Mark color={color} size={size} />;
}

/** A state in words with its mark, so that it never depends on color alone. */
export function StatusPill({ tone, label }: { tone: Tone; label: string }) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const { color, background } = toneColors(colors, tone);
  return (
    <View
      style={[
        styles.pill,
        { backgroundColor: background },
        // The unknown has no color of its own; a dashed edge sets it apart.
        tone === 'unknown' && styles.unknown,
      ]}
    >
      <ToneMark tone={tone} color={color} size={11} />
      <Text numberOfLines={1} style={[styles.label, { color }]}>
        {label}
      </Text>
    </View>
  );
}

/** The pill of a service, in the tone of its state. */
export function ServiceStatusPill({
  service,
  label,
}: {
  service: Pick<DeviceServiceStatus, 'status' | 'degraded' | 'maintenance'>;
  label: string;
}) {
  return <StatusPill tone={serviceTone(service)} label={label} />;
}

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      flexShrink: 1,
      gap: 4,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: layout.radius.pill,
    },
    unknown: { borderWidth: 1, borderStyle: 'dashed', borderColor: colors.muted },
    label: {
      flexShrink: 1,
      fontSize: 11.5,
      fontFamily: layout.font.nativeSansBold,
    },
  });
