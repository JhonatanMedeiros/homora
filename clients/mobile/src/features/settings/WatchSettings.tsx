import { layout, type MobileColors } from '@homora/design-tokens';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { wearSync } from '../../../modules/wear-sync';
import { useServer } from '../../data/ServerProvider';
import { loadPreferences } from '../../data/preferences';
import { t } from '../../i18n/i18n';
import { Button } from '../../ui/components';
import { useStyles } from '../../ui/theme';
import { SettingsSection } from './SettingsSection';

/** Sends the connection to the watch, when this phone can reach one. */
export function WatchSettings() {
  const { connection } = useServer();
  const styles = useStyles(makeStyles);
  const [notice, setNotice] = useState('');

  async function sendToWatch() {
    if (!connection) return;
    try {
      await wearSync?.setDiscreet(loadPreferences().discreet);
      await wearSync?.send(connection.url, connection.token, connection.id);
      setNotice(t('sentToWatch'));
    } catch {
      setNotice(t('watchFailed'));
    }
  }

  if (!wearSync) return null;
  return (
    <SettingsSection title={t('watch')}>
      <Text style={styles.muted}>{t('watchHint')}</Text>
      <Button label={t('sendToWatch')} onPress={() => void sendToWatch()} />
      {notice ? (
        <Text accessibilityLiveRegion="polite" style={styles.text}>
          {notice}
        </Text>
      ) : null}
    </SettingsSection>
  );
}

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    text: {
      color: colors.ink,
      fontSize: layout.type.body,
      fontFamily: layout.font.nativeSansSemiBold,
    },
    muted: { color: colors.muted, fontSize: 13.5, fontFamily: layout.font.nativeSansMedium },
  });
