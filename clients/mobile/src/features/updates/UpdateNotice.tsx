import { layout, type NativeColors } from '@homora/design-tokens';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { t } from '../../i18n/i18n';
import { Button } from '../../ui/components';
import { useStyles } from '../../ui/theme';
import type { Release } from './release';

/** Says that a newer version exists and leads to its page. Nothing is downloaded by the app. */
export function UpdateNotice({ release, onClose }: { release: Release; onClose?: () => void }) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.notice}>
      <Text style={styles.text}>{t('updateAvailable', { version: release.version })}</Text>
      <Button
        variant="outline"
        label={t('seeRelease')}
        onPress={() =>
          void Linking.openURL(release.page).catch((error: unknown) => console.warn(error))
        }
      />
      {onClose ? <Button variant="ghost" label={t('dismiss')} onPress={onClose} /> : null}
    </View>
  );
}

const makeStyles = (colors: NativeColors) =>
  StyleSheet.create({
    notice: {
      gap: layout.spacing.sm,
      padding: layout.spacing.md,
      borderRadius: layout.radius.md,
      borderWidth: 1,
      borderColor: colors.ember,
      backgroundColor: colors.card,
    },
    text: { color: colors.ink, fontSize: layout.type.body },
  });
