import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { layout, type NativeColors } from '@homora/design-tokens';
import { isTokenShaped } from '@homora/device-contract';
import { qrScanner } from '../../../modules/qr-scanner';
import { fetchStatus, normalizeServerUrl, type Connection } from '../../data/api';
import { useServer } from '../../data/ServerProvider';
import { t } from '../../i18n/i18n';
import { failureKey } from '../../i18n/messages';
import { Button, Input } from '../../ui/components';
import { useStyles } from '../../ui/theme';
import { parsePairing } from './pairing';

/** `onDone` is given when another server is being added: it leaves the screen, also on cancel. */
export function ConnectScreen({ onDone }: { onDone?: () => void }) {
  const { connect: onConnected } = useServer();
  const styles = useStyles(makeStyles);
  const [server, setServer] = useState('');
  const [token, setToken] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Saved only after the server accepts it, so a typo never becomes the stored connection.
  async function verify(connection: Connection) {
    setError('');
    setBusy(true);
    const result = await fetchStatus(connection);
    setBusy(false);
    if (!result.ok) return setError(t(failureKey[result.failure]));
    await onConnected(connection);
    onDone?.();
  }

  function connect() {
    const url = normalizeServerUrl(server, __DEV__);
    if (!url) return setError(t('invalidServer'));
    if (!isTokenShaped(token.trim())) return setError(t('invalidToken'));
    void verify({ url, token: token.trim() });
  }

  async function scan() {
    setError('');
    let text: string | null | undefined;
    try {
      text = await qrScanner?.scan();
    } catch (cause) {
      console.warn(cause);
      return setError(t('scannerFailed'));
    }
    // The person closed the scanner.
    if (!text) return;
    const connection = parsePairing(text, __DEV__);
    if (!connection) return setError(t('invalidQr'));
    // Fills the fields too, so the address can be seen and corrected if the server refuses it.
    setServer(connection.url);
    setToken(connection.token);
    await verify(connection);
  }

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
