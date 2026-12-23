import { layout, type MobileColors } from '@homora/design-tokens';
import type { DeviceServiceStatus, DeviceStatus } from '@homora/device-contract';
import { StyleSheet, Text, View } from 'react-native';
import type { ServiceView } from '../../data/preference-values';
import { formatTime, t } from '../../i18n/i18n';
import { useStyles } from '../../ui/theme';
import { UpdateNotice } from '../updates/UpdateNotice';
import { useUpdate } from '../updates/useUpdate';
import type { Filter } from './cards';
import { HomeHighlights } from './HomeHighlights';
import { HomeTitle } from './HomeTitle';
import { ServiceFilters } from './ServiceFilters';
import { StatusSummary } from './StatusSummary';

/** The greeting, notices, the summary, what needs attention, the favorites and the search. */
export function ServicesHeader({
  notice,
  status,
  attention,
  favorites,
  serverUrl,
  error,
  stale,
  query,
  filter,
  view,
  onQuery,
  onFilter,
  onView,
  onRefresh,
}: {
  notice: string;
  status: DeviceStatus | null;
  /** Ordered, the most serious first. */
  attention: readonly DeviceServiceStatus[];
  favorites: readonly DeviceServiceStatus[];
  serverUrl: string;
  view: ServiceView;
  onView: (view: ServiceView) => void;
  error: string;
  /** True while `status` is how things were. */
  stale: boolean;
  query: string;
  filter: Filter;
  onQuery: (query: string) => void;
  onFilter: (filter: Filter) => void;
  onRefresh: () => void;
}) {
  const update = useUpdate();
  const styles = useStyles(makeStyles);
  // The shortcuts to problems and favorites are for looking around, not for a search.
  const browsing = filter === 'all' && query.trim() === '';
  return (
    <View style={styles.header}>
      <HomeTitle generatedAt={status?.generatedAt ?? null} onRefresh={onRefresh} />
      {update.release && !update.dismissed ? (
        <UpdateNotice release={update.release} onClose={update.dismiss} />
      ) : null}
      {notice ? (
        <Text accessibilityLiveRegion="polite" style={styles.muted}>
          {notice}
        </Text>
      ) : null}
      {error || stale ? (
        <Text accessibilityLiveRegion="polite" style={error ? styles.error : styles.muted}>
          {[error, status && t('stale', { time: formatTime(status.generatedAt) })]
            .filter(Boolean)
            .join(' ')}
        </Text>
      ) : null}
      {status ? (
        <>
          <StatusSummary status={status} failed={Boolean(error)} stale={stale} />
          {status.servicesTruncated ? (
            <Text style={styles.muted}>
              {t('servicesTruncated', {
                shown: status.services.length,
                total: status.summary.total,
              })}
            </Text>
          ) : null}
          {status.heartbeatsTruncated ? (
            <Text style={styles.muted}>{t('heartbeatTruncated')}</Text>
          ) : null}
          {status.features.includes('cards') ? null : (
            <Text style={styles.muted}>{t('updateServer')}</Text>
          )}
          {browsing ? (
            <HomeHighlights
              attention={attention}
              favorites={favorites}
              serverUrl={serverUrl}
              stale={stale}
              onSeeAttention={() => onFilter('attention')}
            />
          ) : null}
          <ServiceFilters
            query={query}
            filter={filter}
            view={view}
            onQuery={onQuery}
            onFilter={onFilter}
            onView={onView}
          />
        </>
      ) : error ? null : (
        <Text style={styles.muted}>{t('loading')}</Text>
      )}
    </View>
  );
}

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    header: { gap: 14 },
    muted: { color: colors.muted, fontSize: 13, fontFamily: layout.font.nativeSansMedium },
    error: { color: colors.down, fontSize: 14, fontFamily: layout.font.nativeSansSemiBold },
  });
