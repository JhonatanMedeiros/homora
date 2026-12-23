import { layout, type MobileColors } from '@homora/design-tokens';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { qrScanner } from '../../../modules/qr-scanner';
import { t } from '../../i18n/i18n';
import { Button, Input } from '../../ui/components';
import { BrandMark } from '../../ui/icons';
import { useStyles, useTheme } from '../../ui/theme';
import { useConnectForm } from './useConnectForm';

/** `onDone` is given when another server is being added: it leaves the screen, also on cancel. */
export function ConnectScreen({ onDone }: { onDone?: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const { server, setServer, token, setToken, error, busy, connect, scan } = useConnectForm(onDone);

  return (
    <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
      <View style={styles.brandHeader}>
        <View style={styles.markBox}>
          <BrandMark color={colors.heroInk} accent={colors.ember} size={26} />
        </View>
        <Text accessibilityRole="header" style={styles.title}>
          {t(onDone ? 'addServerTitle' : 'connectTitle')}
        </Text>
        <Text style={styles.hint}>{t('connectHint')}</Text>
      </View>
      {qrScanner ? (
        <Button disabled={busy} label={t('scanQr')} onPress={() => void scan()} />
      ) : null}
      <View style={styles.card}>
        <View style={styles.field}>
          <Text style={styles.label}>{t('serverLabel')}</Text>
          <Input
            accessibilityLabel={t('serverLabel')}
            autoCapitalize="none"
            autoCorrect={false}
            inputMode="url"
            placeholder="https://homora.example.com"
            style={styles.input}
            value={server}
            onChangeText={setServer}
          />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>{t('tokenLabel')}</Text>
          <Input
            accessibilityLabel={t('tokenLabel')}
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
            placeholder="hmd_…"
            style={styles.input}
            value={token}
            onChangeText={setToken}
          />
        </View>
        {error ? (
          <Text accessibilityLiveRegion="polite" style={styles.error}>
            {error}
          </Text>
        ) : null}
        <Button
          variant={qrScanner ? 'outline' : 'default'}
          disabled={busy}
          label={t('connect')}
          onPress={connect}
        />
      </View>
      {onDone ? <Button variant="ghost" label={t('cancel')} onPress={onDone} /> : null}
    </ScrollView>
  );
}

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    screen: { padding: layout.spacing.lg, gap: layout.spacing.lg },
    brandHeader: { gap: 8, paddingTop: layout.spacing.sm },
    markBox: {
      width: 52,
      height: 52,
      borderRadius: 18,
      backgroundColor: colors.hero,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },
    title: {
      color: colors.ink,
      fontSize: layout.type.display,
      fontFamily: layout.font.nativeDisplayBlack,
      letterSpacing: -0.6,
    },
    hint: {
      color: colors.muted,
      fontSize: layout.type.body,
      fontFamily: layout.font.nativeSansMedium,
      lineHeight: 20,
    },
    card: {
      gap: layout.spacing.md,
      padding: layout.spacing.lg,
      borderRadius: layout.radius.card,
      backgroundColor: colors.card,
    },
    field: { gap: 6 },
    label: {
      color: colors.ink,
      fontSize: 13,
      fontFamily: layout.font.nativeSansBold,
    },
    input: { backgroundColor: colors.cardSoft },
    error: {
      color: colors.down,
      fontSize: 13.5,
      fontFamily: layout.font.nativeSansSemiBold,
    },
  });
