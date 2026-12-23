import { layout, type MobileColors } from '@homora/design-tokens';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { formatTime, t } from '../../i18n/i18n';
import { failureKey } from '../../i18n/messages';
import { Button } from '../../ui/components';
import { DOCK_CLEARANCE, useStyles, useTheme } from '../../ui/theme';
import { IncidentTimeline } from './IncidentTimeline';
import { useIncidents } from './useIncidents';

export function IncidentsScreen() {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const { status, supported, value, savedAt, failure, retry, refreshing, pull } = useIncidents();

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
      <Text accessibilityRole="header" style={styles.title}>
        {t('incidentsTitle')}
      </Text>
      {failure ? (
        <View style={styles.section}>
          <Text accessibilityLiveRegion="polite" style={styles.error}>
            {t(failure === 'not-found' ? 'incidentsUnavailable' : failureKey[failure])}
          </Text>
          <Button variant="outline" label={t('refresh')} onPress={retry} />
        </View>
      ) : null}
      {savedAt === null ? null : (
        <Text accessibilityLiveRegion="polite" style={styles.saved}>
          {t('savedHistory', { time: formatTime(new Date(savedAt).toISOString()) })}
        </Text>
      )}
      {status && !supported ? (
        <Text style={styles.muted}>{t('incidentsUnavailable')}</Text>
      ) : value ? (
        <IncidentTimeline value={value} saved={savedAt !== null} />
      ) : failure ? (
        <Text style={styles.muted}>{t('nothingSaved')}</Text>
      ) : (
        <Text style={styles.muted}>{t('loading')}</Text>
      )}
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
    section: { gap: layout.spacing.sm },
    muted: { color: colors.muted, fontSize: 14, fontFamily: layout.font.nativeSansMedium },
    error: { color: colors.down, fontSize: 14, fontFamily: layout.font.nativeSansSemiBold },
    saved: { color: colors.warn, fontSize: 13.5, fontFamily: layout.font.nativeSansSemiBold },
  });
