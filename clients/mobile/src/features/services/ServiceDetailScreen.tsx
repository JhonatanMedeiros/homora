import { layout, type MobileColors } from '@homora/design-tokens';
import { RefreshControl, ScrollView, StyleSheet, Text } from 'react-native';
import { formatTime, t } from '../../i18n/i18n';
import { failureKey } from '../../i18n/messages';
import { useStyles, useTheme } from '../../ui/theme';
import { ServiceDetailHistory } from './ServiceDetailHistory';
import { ServiceDetailIdentity } from './ServiceDetailIdentity';
import { ServiceDetailTop } from './ServiceDetailTop';
import { useServiceDetail } from './useServiceDetail';

export function ServiceDetailScreen({ id }: { id: number }) {
  const view = useServiceDetail(id);
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const { connection, status, failure, stale, service, supported } = view;
  const { detail, range, setRange } = view;
  const { favorite, toggle, back, refreshing, pull } = view;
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
      <ServiceDetailTop
        name={service?.name ?? null}
        favorite={favorite}
        onBack={back}
        onToggleFavorite={toggle}
      />
      {failure ? (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          {t(failureKey[failure])}
          {status ? ` ${t('stale', { time: formatTime(status.generatedAt) })}` : ''}
        </Text>
      ) : null}
      {stale && !failure && status ? (
        <Text style={styles.muted}>{t('stale', { time: formatTime(status.generatedAt) })}</Text>
      ) : null}
      {service ? (
        <>
          <ServiceDetailIdentity
            service={service}
            serverUrl={connection?.url ?? ''}
            stale={stale}
          />
          {supported ? (
            <ServiceDetailHistory range={range} onRange={setRange} detail={detail} />
          ) : (
            <Text style={styles.muted}>{t('detailUnavailable')}</Text>
          )}
        </>
      ) : (
        <Text style={styles.muted}>
          {t(status ? 'serviceGone' : failure ? 'nothingSaved' : 'loading')}
        </Text>
      )}
    </ScrollView>
  );
}

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    screen: { padding: layout.spacing.lg, paddingBottom: layout.spacing.xl, gap: 14 },
    muted: { color: colors.muted, fontSize: 13, fontFamily: layout.font.nativeSansMedium },
    error: { color: colors.down, fontSize: 14, fontFamily: layout.font.nativeSansSemiBold },
  });
