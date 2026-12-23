import { layout, type MobileColors } from '@homora/design-tokens';
import type { ReviewService } from '@homora/device-contract';
import { useRouter } from 'expo-router';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Connection } from '../../data/api';
import { useServer } from '../../data/ServerProvider';
import { formatTime, t } from '../../i18n/i18n';
import type { MessageKey } from '../../i18n/messages';
import { Button } from '../../ui/components';
import { useStyles } from '../../ui/theme';
import { useReviewDetail } from './useReviewDetail';

const LABELS: Record<string, MessageKey> = {
  name: 'reviewFieldName',
  url: 'reviewFieldUrl',
  category: 'reviewFieldCategory',
  description: 'reviewFieldDescription',
  icon: 'reviewFieldIcon',
  position: 'reviewFieldPosition',
  allowPrivate: 'reviewFieldAllowPrivate',
  checkInsecure: 'reviewFieldCheckInsecure',
  openTarget: 'reviewFieldOpenTarget',
  checkType: 'reviewFieldCheckType',
  expectedStatus: 'reviewFieldExpectedStatus',
  checkPath: 'reviewFieldCheckPath',
  checkUrl: 'reviewFieldCheckUrl',
  checkMatch: 'reviewFieldCheckMatch',
  checkInterval: 'reviewFieldCheckInterval',
  alias: 'reviewFieldAlias',
  host: 'reviewFieldHost',
  hostExternal: 'reviewFieldHostExternal',
  links: 'reviewFieldLinks',
};

export function ReviewDetailScreen({ id }: { id: string }) {
  const { connection } = useServer();
  return connection ? (
    <Detail key={`${connection.id}:${id}`} connection={connection} id={id} />
  ) : null;
}

function Detail({ connection, id }: { connection: Connection; id: string }) {
  const styles = useStyles(makeStyles);
  const router = useRouter();
  const { review, busy, error, done, load, decide } = useReviewDetail(connection, id);
  const confirm = (approve: boolean) =>
    Alert.alert(
      t(approve ? 'reviewConfirmApprove' : 'reviewConfirmReject'),
      t('reviewConfirmHint'),
      [
        { text: t('cancel'), style: 'cancel' },
        {
          text: t(approve ? 'reviewApprove' : 'reviewReject'),
          style: approve && review?.change.op === 'delete' ? 'destructive' : 'default',
          onPress: () => void decide(approve),
        },
      ],
    );
  const fields = (label: string, service: ReviewService | null) =>
    service && (
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.heading}>
          {label}
        </Text>
        {Object.entries(service)
          .filter(([key]) => key !== 'id')
          .map(([key, value]) => (
            <View key={key}>
              <Text style={styles.muted}>{t(LABELS[key])}</Text>
              <Text selectable style={styles.text}>
                {value === null
                  ? '—'
                  : typeof value === 'boolean'
                    ? t(value ? 'reviewYes' : 'reviewNo')
                    : typeof value === 'object'
                      ? JSON.stringify(value, null, 2)
                      : String(value)}
              </Text>
            </View>
          ))}
      </View>
    );
  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Button variant="ghost" label={t('back')} onPress={() => router.back()} />
      {error ? (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          {error}
        </Text>
      ) : null}
      {done ? (
        <Text accessibilityLiveRegion="polite" style={styles.text}>
          {t('reviewDone')}
        </Text>
      ) : null}
      {!review && !error && !done ? <Text style={styles.muted}>{t('loading')}</Text> : null}
      {review && (
        <>
          <Text accessibilityRole="header" style={styles.title}>
            {t(
              review.change.op === 'create'
                ? 'reviewCreate'
                : review.change.op === 'update'
                  ? 'reviewUpdate'
                  : 'reviewDelete',
            )}
          </Text>
          <Text style={styles.muted}>
            {t('reviewAuthor', { name: review.author })} ·{' '}
            {t('reviewExpires', { time: formatTime(new Date(review.expiresAt).toISOString()) })}
          </Text>
          <Text style={styles.muted}>
            {t(review.change.op === 'delete' ? 'reviewDeleteRisk' : 'reviewAttention')}
          </Text>
          {fields(t('reviewBefore'), review.before)}
          {review.change.op !== 'delete' && fields(t('reviewAfter'), review.change.service)}
          {review.change.op === 'create' && review.change.page && (
            <View style={styles.card}>
              <Text style={styles.muted}>{t('reviewFieldPage')}</Text>
              <Text style={styles.text}>{review.change.page}</Text>
            </View>
          )}
          <Button disabled={busy} label={t('reviewApprove')} onPress={() => confirm(true)} />
          <Button
            disabled={busy}
            variant="outline"
            label={t('reviewReject')}
            onPress={() => confirm(false)}
          />
        </>
      )}
      {error && (
        <Button
          variant="outline"
          disabled={busy}
          label={t('refresh')}
          onPress={() => void load()}
        />
      )}
    </ScrollView>
  );
}

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    screen: { padding: layout.spacing.lg, paddingBottom: layout.spacing.xl, gap: 14 },
    title: {
      color: colors.ink,
      fontSize: layout.type.title,
      fontFamily: layout.font.nativeDisplayBlack,
      letterSpacing: -0.4,
    },
    heading: {
      color: colors.ink,
      fontSize: 15,
      fontFamily: layout.font.nativeDisplay,
    },
    card: {
      gap: 10,
      padding: layout.spacing.lg,
      borderRadius: layout.radius.card,
      backgroundColor: colors.card,
    },
    text: {
      color: colors.ink,
      fontSize: layout.type.body,
      fontFamily: layout.font.nativeSansSemiBold,
    },
    muted: {
      color: colors.muted,
      fontSize: 13,
      fontFamily: layout.font.nativeSansMedium,
    },
    error: {
      color: colors.down,
      fontSize: 13.5,
      fontFamily: layout.font.nativeSansSemiBold,
    },
  });
