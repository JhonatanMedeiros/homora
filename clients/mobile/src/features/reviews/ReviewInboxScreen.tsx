import { layout, type MobileColors } from '@homora/design-tokens';
import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Connection } from '../../data/api';
import { useServer } from '../../data/ServerProvider';
import { formatTime, t } from '../../i18n/i18n';
import { Button } from '../../ui/components';
import { DOCK_CLEARANCE, useStyles } from '../../ui/theme';
import { useReviews } from './useReviews';

export function ReviewInboxScreen() {
  const { connection } = useServer();
  return connection ? <Inbox key={connection.id} connection={connection} /> : null;
}

function Inbox({ connection }: { connection: Connection }) {
  const styles = useStyles(makeStyles);
  const router = useRouter();
  const { items, next, busy, error, refresh, more } = useReviews(connection);
  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Text accessibilityRole="header" style={styles.title}>
        {t('reviewInbox')}
      </Text>
      <Text style={styles.muted}>{t('reviewInboxHint')}</Text>
      {error ? (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          {error}
        </Text>
      ) : null}
      {items === null && !error ? <Text style={styles.muted}>{t('loading')}</Text> : null}
      {items?.length === 0 ? <Text style={styles.muted}>{t('reviewEmpty')}</Text> : null}
      {items?.map((item) => (
        <View key={item.id} style={styles.card}>
          <Text style={styles.text}>{t('reviewAuthor', { name: item.author })}</Text>
          <Text style={styles.muted}>
            {t('reviewExpires', { time: formatTime(new Date(item.expiresAt).toISOString()) })}
          </Text>
          {item.supported && item.state === 'pending' ? (
            <Button
              label={t('reviewTitle')}
              onPress={() =>
                router.push({
                  pathname: '/proposal/[id]',
                  params: { id: item.id, pairing: connection.id },
                })
              }
            />
          ) : (
            <Text style={styles.muted}>
              {t(item.state === 'stale' ? 'reviewStale' : 'reviewWebOnly')}
            </Text>
          )}
        </View>
      ))}
      {next && (
        <Button
          variant="outline"
          disabled={busy}
          label={t('reviewLoadMore')}
          onPress={() => void more()}
        />
      )}
      <Button
        variant="outline"
        disabled={busy}
        label={t('refresh')}
        onPress={() => void refresh()}
      />
    </ScrollView>
  );
}

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    screen: { padding: layout.spacing.lg, paddingBottom: DOCK_CLEARANCE, gap: layout.spacing.lg },
    title: {
      color: colors.ink,
      fontSize: layout.type.display,
      fontFamily: layout.font.nativeDisplayBlack,
      letterSpacing: -0.6,
    },
    card: {
      gap: layout.spacing.sm,
      padding: layout.spacing.lg,
      borderRadius: layout.radius.card,
      backgroundColor: colors.card,
    },
    text: {
      color: colors.ink,
      fontSize: 15,
      fontFamily: layout.font.nativeSansBold,
    },
    muted: {
      color: colors.muted,
      fontSize: 13.5,
      fontFamily: layout.font.nativeSansMedium,
    },
    error: {
      color: colors.down,
      fontSize: 13.5,
      fontFamily: layout.font.nativeSansSemiBold,
    },
  });
