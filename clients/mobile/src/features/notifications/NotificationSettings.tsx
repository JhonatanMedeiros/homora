import { layout, type MobileColors } from '@homora/design-tokens';
import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useServer } from '../../data/ServerProvider';
import { loadPreferences } from '../../data/preferences';
import { NOTIFICATION_CHOICES, type NotificationChoice } from '../../data/preference-values';
import { t } from '../../i18n/i18n';
import type { MessageKey } from '../../i18n/messages';
import { Choices } from '../../ui/components';
import { useStyles } from '../../ui/theme';
import { chooseNotifications, notificationsAllowed } from './alerts';

const LABELS: Record<NotificationChoice, MessageKey> = {
  off: 'notifyOff',
  all: 'notifyAll',
  favorites: 'notifyFavorites',
};

export function NotificationSettings() {
  const { connection, status } = useServer();
  const styles = useStyles(makeStyles);
  const [choice, setChoice] = useState(() => loadPreferences().notifications);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    // The permission can be taken away in the system settings.
    if (choice !== 'off') void notificationsAllowed().then((allowed) => setBlocked(!allowed));
  }, [choice]);

  async function choose(next: NotificationChoice) {
    const current = connection && status ? { connection, status } : null;
    const saved = await chooseNotifications(next, current);
    if (saved) setChoice(next);
    setBlocked(!saved);
  }

  return (
    <>
      <Text style={styles.muted}>{t('notifyHint')}</Text>
      <Choices
        label={t('notifications')}
        options={NOTIFICATION_CHOICES.map((value) => ({ value, label: t(LABELS[value]) }))}
        value={choice}
        onChange={(next) => void choose(next).catch((error: unknown) => console.warn(error))}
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
