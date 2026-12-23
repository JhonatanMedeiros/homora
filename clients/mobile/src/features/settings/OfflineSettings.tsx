import { layout, type MobileColors } from '@homora/design-tokens';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { BUDGET_BYTES, RETENTION_DAYS } from '../../data/history';
import { loadPreferences, savePreferences } from '../../data/preferences';
import { useServer } from '../../data/ServerProvider';
import { t } from '../../i18n/i18n';
import { Button, Choices } from '../../ui/components';
import { useStyles } from '../../ui/theme';
import { SettingsSection } from './SettingsSection';

/** Whether answers are kept to be read without a connection, and erasing them. */
export function OfflineSettings() {
  const { clearHistory } = useServer();
  const styles = useStyles(makeStyles);
  const [keep, setKeep] = useState(() => loadPreferences().offlineHistory);
  const [cleared, setCleared] = useState(false);

  function choose(value: 'keep' | 'none') {
    const next = value === 'keep';
    savePreferences({ offlineHistory: next });
    setKeep(next);
    setCleared(false);
    if (!next) clearHistory();
  }

  function clear() {
    clearHistory();
    setCleared(true);
  }

  return (
    <SettingsSection title={t('offlineHistory')}>
      <Text style={styles.muted}>
        {t('offlineHint', { days: RETENTION_DAYS, size: BUDGET_BYTES / 1024 / 1024 })}
      </Text>
      <Choices
        label={t('offlineHistory')}
        options={[
          { value: 'keep', label: t('keepHistory') },
          { value: 'none', label: t('noHistory') },
        ]}
        value={keep ? 'keep' : 'none'}
        onChange={choose}
      />
      <Button variant="outline" label={t('clearHistory')} disabled={!keep} onPress={clear} />
      {cleared ? (
        <Text accessibilityLiveRegion="polite" style={styles.muted}>
          {t('historyCleared')}
        </Text>
      ) : null}
    </SettingsSection>
  );
}

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    muted: { color: colors.muted, fontSize: 13.5, fontFamily: layout.font.nativeSansMedium },
  });
