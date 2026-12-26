import { layout, type MobileColors } from '@homora/design-tokens';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useServer } from '../../data/ServerProvider';
import { failureText, formatTime, t } from '../../i18n/i18n';
import { BackButton } from '../../ui/BackButton';
import { useStyles, useTheme } from '../../ui/theme';
import { NetworkLinkRow } from './NetworkLinkRow';

/** The references of the last answer, or why there is none to show. */
function Summary() {
  const { status, failure, stale } = useServer();
  const styles = useStyles(makeStyles);
  if (!status) return <Text style={styles.muted}>{t(failure ? 'nothingSaved' : 'loading')}</Text>;
  const links = status.network?.links;
  if (links === undefined) return <Text style={styles.muted}>{t('networkUnsupported')}</Text>;
  if (links.length === 0) return <Text style={styles.muted}>{t('networkNone')}</Text>;
  return (
    <>
      {links.map((link) => (
        <View key={link.kind} accessible style={styles.card}>
          <NetworkLinkRow link={link} cached={stale} />
        </View>
      ))}
      <Text style={styles.muted}>{t('networkHint')}</Text>
    </>
  );
}

/** What the server says about the connectivity references, or why it says nothing. */
export function NetworkScreen() {
  const { status, failure, stale, refresh } = useServer();
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const [refreshing, setRefreshing] = useState(false);

  async function pull() {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }

  return (
    <ScrollView
      contentContainerStyle={styles.screen}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColor={colors.ember}
          colors={[colors.ember]}
          progressBackgroundColor={colors.card}
          onRefresh={pull}
        />
      }
    >
      <View style={styles.top}>
        <BackButton onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      </View>
      <Text accessibilityRole="header" style={styles.title}>
        {t('networkTitle')}
      </Text>
      {failure ? (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          {failureText(failure)}
        </Text>
      ) : null}
      {status ? (
        <Text style={styles.muted}>
          {t(stale ? 'stale' : 'updated', { time: formatTime(status.generatedAt) })}
        </Text>
      ) : null}
      <Summary />
    </ScrollView>
  );
}

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    screen: { padding: layout.spacing.lg, paddingBottom: layout.spacing.xl, gap: 14 },
    top: { flexDirection: 'row' },
    title: { color: colors.ink, fontSize: 24, fontFamily: layout.font.nativeDisplayBlack },
    card: {
      padding: layout.spacing.lg,
      borderRadius: layout.radius.card,
      backgroundColor: colors.card,
    },
    muted: { color: colors.muted, fontSize: 13, fontFamily: layout.font.nativeSansMedium },
    error: { color: colors.down, fontSize: 14, fontFamily: layout.font.nativeSansSemiBold },
  });
