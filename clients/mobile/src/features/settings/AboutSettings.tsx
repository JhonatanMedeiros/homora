import { layout, type MobileColors } from '@homora/design-tokens';
import Constants from 'expo-constants';
import { StyleSheet, Text } from 'react-native';
import { t } from '../../i18n/i18n';
import { useStyles } from '../../ui/theme';
import { UpdateNotice } from '../updates/UpdateNotice';
import { useUpdate } from '../updates/useUpdate';
import { SettingsSection } from './SettingsSection';

/** The version of the app, and the release that replaces it when there is one. */
export function AboutSettings() {
  const update = useUpdate();
  const styles = useStyles(makeStyles);
  return (
    <SettingsSection title={t('about')}>
      <Text style={styles.text}>
        {t('version', { version: Constants.expoConfig?.version ?? '–' })}
      </Text>
      {update.release ? <UpdateNotice release={update.release} /> : null}
    </SettingsSection>
  );
}

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    text: { color: colors.ink, fontSize: layout.type.body, fontFamily: layout.font.nativeMono },
  });
