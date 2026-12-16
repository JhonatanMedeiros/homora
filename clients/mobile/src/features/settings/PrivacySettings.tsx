import { type NativeColors, layout } from '@homora/design-tokens';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { loadPreferences, savePreferences } from '../../data/preferences';
import { t } from '../../i18n/i18n';
import { Choices } from '../../ui/components';
import { useStyles } from '../../ui/theme';
import { dismissAlerts } from '../notifications/alerts';
import { showAppearance } from '../widgets/home-screen';
import { SettingsSection } from './SettingsSection';

const warn = (error: unknown) => console.warn(error);

/** Discreet mode: generic labels wherever names are seen without opening the app. */
export function PrivacySettings() {
  const styles = useStyles(makeStyles);
  const [discreet, setDiscreet] = useState(() => loadPreferences().discreet);

  function choose(value: 'names' | 'discreet') {
    const next = value === 'discreet';
    savePreferences({ discreet: next });
    setDiscreet(next);
    showAppearance();
    if (next) void dismissAlerts().catch(warn);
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

const makeStyles = (colors: NativeColors) =>
  StyleSheet.create({
    muted: { color: colors.muted, fontSize: layout.type.body },
  });
