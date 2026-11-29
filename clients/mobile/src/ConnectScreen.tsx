import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { fetchStatus, isTokenShaped, normalizeServerUrl, type Connection } from './api';
import { t } from './i18n';
import { failureKey } from './messages';
import { colors } from './theme';
import { Button } from './ui';

export function ConnectScreen({ onConnected }: { onConnected: (value: Connection) => void }) {
  const [server, setServer] = useState('');
  const [token, setToken] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function connect() {
    const url = normalizeServerUrl(server, __DEV__);
    if (!url) return setError(t('invalidServer'));
    if (!isTokenShaped(token.trim())) return setError(t('invalidToken'));
    setError('');
    setBusy(true);
    const connection = { url, token: token.trim() };
    // Saved only after the server accepts it, so a typo never becomes the stored connection.
    const result = await fetchStatus(connection);
    setBusy(false);
    if (result.ok) onConnected(connection);
    else setError(t(failureKey[result.failure]));
  }

  return (
    <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
      <Text accessibilityRole="header" style={styles.title}>
        {t('connectTitle')}
      </Text>
      <Text style={styles.hint}>{t('connectHint')}</Text>
      <View style={styles.field}>
        <Text style={styles.label}>{t('serverLabel')}</Text>
        <TextInput
          accessibilityLabel={t('serverLabel')}
          autoCapitalize="none"
          autoCorrect={false}
          inputMode="url"
          placeholder="https://homora.example.com"
          placeholderTextColor={colors.muted}
          style={styles.input}
          value={server}
          onChangeText={setServer}
        />
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>{t('tokenLabel')}</Text>
        <TextInput
          accessibilityLabel={t('tokenLabel')}
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry
          placeholder="hmd_…"
          placeholderTextColor={colors.muted}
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
      <Button primary disabled={busy} label={t('connect')} onPress={() => void connect()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 16, gap: 16 },
  title: { color: colors.ink, fontSize: 24, fontWeight: '600' },
  hint: { color: colors.muted, fontSize: 14 },
  field: { gap: 6 },
  label: { color: colors.ink, fontSize: 14, fontWeight: '500' },
  input: {
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    color: colors.ink,
    fontSize: 15,
  },
  error: { color: colors.down, fontSize: 14 },
});
