import { layout, type NativeColors } from '@homora/design-tokens';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { formatTime, t } from '../../i18n/i18n';
import { failureKey } from '../../i18n/messages';
import { Button } from '../../ui/components';
import { useStyles, useTheme } from '../../ui/theme';
import { IncidentTimeline } from './IncidentTimeline';
import { useIncidents } from './useIncidents';

export function IncidentsScreen() {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const { status, supported, value, failure, retry, refreshing, pull } = useIncidents();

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
            {value ? ` ${t('stale', { time: formatTime(value.generatedAt) })}` : ''}
          </Text>
          <Button variant="outline" label={t('refresh')} onPress={retry} />
        </View>
      ) : null}
      {status && !supported ? (
        <Text style={styles.muted}>{t('incidentsUnavailable')}</Text>
      ) : value ? (
        <IncidentTimeline value={value} />
      ) : failure ? null : (
        <Text style={styles.muted}>{t('loading')}</Text>
      )}
    </ScrollView>
  );
}

const makeStyles = (colors: NativeColors) =>
  StyleSheet.create({
    screen: { padding: layout.spacing.lg, gap: layout.spacing.lg },
    title: { color: colors.ink, fontSize: layout.type.title, fontWeight: '600' },
    section: { gap: layout.spacing.sm },
    muted: { color: colors.muted, fontSize: 14 },
    error: { color: colors.down, fontSize: 14 },
  });
