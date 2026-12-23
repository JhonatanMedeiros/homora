import { StyleSheet, Text } from 'react-native';
import { layout, type MobileColors } from '@homora/design-tokens';
import type { Connection } from '../../data/api';
import { useServer } from '../../data/ServerProvider';
import { t } from '../../i18n/i18n';
import { Button, Input } from '../../ui/components';
import { useStyles } from '../../ui/theme';
import { SettingsSection } from './SettingsSection';
import { useReviewSettings } from './useReviewSettings';

export function ReviewSettings() {
  const { connection } = useServer();
  return connection ? (
    <ReviewSettingsForConnection key={connection.id} connection={connection} />
  ) : null;
}

function ReviewSettingsForConnection({ connection }: { connection: Connection }) {
  const styles = useStyles(makeStyles);
  const { token, setToken, connected, busy, error, pair, scan, forget, canScan } =
    useReviewSettings(connection);
  return (
    <SettingsSection title={t('reviewTitle')}>
      <Text style={styles.text}>{t('reviewPairHint')}</Text>
      {connected ? (
        <>
          <Text style={styles.text}>{t('reviewConnected')}</Text>
          <Button
            variant="outline"
            disabled={busy}
            label={t('reviewForget')}
            onPress={() => void forget()}
          />
        </>
      ) : (
        <>
          {canScan && <Button disabled={busy} label={t('scanQr')} onPress={() => void scan()} />}
          <Input
            accessibilityLabel={t('reviewTokenLabel')}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.input}
            value={token}
            onChangeText={setToken}
            placeholder="hmr_…"
          />
          <Button
            variant="outline"
            disabled={busy || !token.trim()}
            label={t('reviewConnect')}
            onPress={() => void pair(token.trim())}
          />
        </>
      )}
      {error ? (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </SettingsSection>
  );
}

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    text: { color: colors.muted, fontSize: 13.5, fontFamily: layout.font.nativeSansMedium },
    input: { backgroundColor: colors.cardSoft },
    error: { color: colors.down, fontSize: 13.5, fontFamily: layout.font.nativeSansSemiBold },
  });
