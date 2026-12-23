import { type MobileColors, layout } from '@homora/design-tokens';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { loadPreferences } from '../../data/preferences';
import { applyDiscreet } from '../../data/server-effects';
import { t } from '../../i18n/i18n';
import { Choices } from '../../ui/components';
import { useStyles } from '../../ui/theme';
import { SettingsSection } from './SettingsSection';

/** Discreet mode: generic labels wherever names are seen without opening the app. */
export function PrivacySettings() {
  const styles = useStyles(makeStyles);
  const [discreet, setDiscreet] = useState(() => loadPreferences().discreet);

  function choose(value: 'names' | 'discreet') {
    const next = value === 'discreet';
    applyDiscreet(next);
    setDiscreet(next);
  }

  return (
    <SettingsSection title={t('privacy')}>
      <Text style={styles.muted}>{t('discreetHint')}</Text>
      <Choices
        label={t('discreetMode')}
        options={[
          { value: 'names', label: t('showNames') },
          { value: 'discreet', label: t('discreetMode') },
        ]}
        value={discreet ? 'discreet' : 'names'}
        onChange={choose}
      />
    </SettingsSection>
  );
}

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    muted: { color: colors.muted, fontSize: 13.5, fontFamily: layout.font.nativeSansMedium },
  });
