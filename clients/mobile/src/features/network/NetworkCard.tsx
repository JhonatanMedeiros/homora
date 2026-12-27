import { layout, type MobileColors } from '@homora/design-tokens';
import type { DeviceNetwork } from '@homora/device-contract';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';
import { t } from '../../i18n/i18n';
import { useStyles } from '../../ui/theme';
import { NetworkLinkRow } from './NetworkLinkRow';

/** The network on the home screen; it opens the detail. Shown only with a reference marked. */
export function NetworkCard({ data, cached }: { data: DeviceNetwork; cached: boolean }) {
  const router = useRouter();
  const styles = useStyles(makeStyles);
  if (data.links.length === 0) return null;
  return (
    <Pressable
      accessibilityHint={t('networkDetails')}
      accessibilityRole="button"
      onPress={() => router.push('/network')}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <Text style={styles.title}>{t('networkTitle')}</Text>
      {data.links.map((link) => (
        <NetworkLinkRow key={link.kind} link={link} cached={cached} />
      ))}
    </Pressable>
  );
}

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    card: {
      gap: 10,
      padding: layout.spacing.lg,
      borderRadius: layout.radius.card,
      backgroundColor: colors.card,
    },
    pressed: { opacity: 0.78 },
    title: { color: colors.ink, fontSize: 16, fontFamily: layout.font.nativeDisplay },
  });
