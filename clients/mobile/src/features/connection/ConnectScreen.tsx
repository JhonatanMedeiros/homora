import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { layout, type NativeColors } from '@homora/design-tokens';
import { qrScanner } from '../../../modules/qr-scanner';
import { t } from '../../i18n/i18n';
import { Button, Input } from '../../ui/components';
import { useStyles } from '../../ui/theme';
import { useConnectForm } from './useConnectForm';

/** `onDone` is given when another server is being added: it leaves the screen, also on cancel. */
export function ConnectScreen({ onDone }: { onDone?: () => void }) {
  const styles = useStyles(makeStyles);
  const { server, setServer, token, setToken, error, busy, connect, scan } = useConnectForm(onDone);

  return (
    <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
      <Text accessibilityRole="header" style={styles.title}>
        {t(onDone ? 'addServerTitle' : 'connectTitle')}
      </Text>
      <Text style={styles.hint}>{t('connectHint')}</Text>
      {qrScanner ? (
        <Button disabled={busy} label={t('scanQr')} onPress={() => void scan()} />
      ) : null}
      <View style={styles.field}>
        <Text style={styles.label}>{t('serverLabel')}</Text>
        <Input
          accessibilityLabel={t('serverLabel')}
          autoCapitalize="none"
          autoCorrect={false}
          inputMode="url"
          placeholder="https://homora.example.com"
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
      {onDone ? <Button variant="ghost" label={t('cancel')} onPress={onDone} /> : null}
    </ScrollView>
  );
}

const makeStyles = (colors: NativeColors) =>
  StyleSheet.create({
    screen: { padding: layout.spacing.lg, gap: layout.spacing.lg },
    title: { color: colors.ink, fontSize: layout.type.title, fontWeight: '600' },
    hint: { color: colors.muted, fontSize: layout.type.body },
    field: { gap: 6 },
    label: { color: colors.ink, fontSize: layout.type.body, fontWeight: '500' },
    error: { color: colors.down, fontSize: layout.type.body },
  });
