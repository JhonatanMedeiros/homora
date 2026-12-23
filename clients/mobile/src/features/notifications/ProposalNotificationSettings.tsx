import { layout, type MobileColors } from '@homora/design-tokens';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { loadPreferences } from '../../data/preferences';
import { t } from '../../i18n/i18n';
import { Choices } from '../../ui/components';
import { useStyles } from '../../ui/theme';
import { chooseProposalNotifications } from './proposal-alerts';

export function ProposalNotificationSettings() {
  const styles = useStyles(makeStyles);
  const [enabled, setEnabled] = useState(() => loadPreferences().proposalNotifications);
  const [blocked, setBlocked] = useState(false);
  async function choose(next: 'on' | 'off') {
    try {
      const saved = await chooseProposalNotifications(next === 'on');
      if (saved) setEnabled(next === 'on');
      setBlocked(!saved);
    } catch {
      setBlocked(true);
    }
  }
  return (
    <>
      <Text style={styles.muted}>{t('reviewNotifyHint')}</Text>
      <Choices
        label={t('reviewNotify')}
        options={[
          { value: 'off', label: t('notifyOff') },
          { value: 'on', label: t('reviewNotifyOn') },
        ]}
        value={enabled ? 'on' : 'off'}
        onChange={(next) => void choose(next)}
      />
      {blocked ? (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          {t('notifyDenied')}
        </Text>
      ) : null}
    </>
  );
}
const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    muted: { color: colors.muted, fontSize: 13.5, fontFamily: layout.font.nativeSansMedium },
    error: { color: colors.down, fontSize: 13.5, fontFamily: layout.font.nativeSansSemiBold },
  });
