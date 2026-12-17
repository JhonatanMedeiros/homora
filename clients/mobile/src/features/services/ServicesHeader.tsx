import { layout, type NativeColors } from '@homora/design-tokens';
import type { DeviceStatus } from '@homora/device-contract';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatTime, t } from '../../i18n/i18n';
import type { MessageKey } from '../../i18n/messages';
import { Choices, Input } from '../../ui/components';
import { RefreshIcon } from '../../ui/icons';
import { useStyles, useTheme } from '../../ui/theme';
import { UpdateNotice } from '../updates/UpdateNotice';
import { useUpdate } from '../updates/useUpdate';
import { FILTERS, type Filter } from './cards';
import { StatusSummary } from './StatusSummary';

const FILTER_LABELS: Record<Filter, MessageKey> = {
  all: 'filterAll',
  attention: 'attention',
  favorites: 'filterFavorites',
};

/** The title, the refresh button, notices, the summary, the search and the filters. */
export function ServicesHeader({
  notice,
  status,
  error,
  stale,
  query,
  filter,
  onQuery,
  onFilter,
  onRefresh,
}: {
  notice: string;
  status: DeviceStatus | null;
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
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.header}>
      <View style={styles.top}>
        <View style={styles.heading}>
          <Text accessibilityRole="header" style={styles.title}>
            {t('appName')}
          </Text>
          {status ? (
            <Text style={styles.muted}>
              {t('updated', { time: formatTime(status.generatedAt) })}
            </Text>
          ) : null}
        </View>
        <Pressable
          accessibilityLabel={t('refresh')}
          accessibilityRole="button"
          onPress={onRefresh}
          style={styles.refresh}
        >
          <RefreshIcon color={colors.ink} size={22} />
        </Pressable>
      </View>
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
          <Input
            accessibilityLabel={t('search')}
            autoCapitalize="none"
            autoCorrect={false}
            inputMode="search"
            placeholder={t('search')}
            value={query}
            onChangeText={onQuery}
          />
          <Choices
            label={t('filter')}
            options={FILTERS.map((value) => ({ value, label: t(FILTER_LABELS[value]) }))}
            value={filter}
            onChange={onFilter}
          />
        </>
      ) : error ? null : (
        <Text style={styles.muted}>{t('loading')}</Text>
      )}
    </View>
  );
}

const makeStyles = (colors: NativeColors) =>
  StyleSheet.create({
    header: { gap: layout.spacing.md },
    top: { flexDirection: 'row', alignItems: 'center', gap: layout.spacing.sm },
    heading: { flex: 1 },
    title: { color: colors.ink, fontSize: layout.type.title, fontWeight: '600' },
    refresh: {
      width: layout.control.touch,
      height: layout.control.touch,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: layout.radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    muted: { color: colors.muted, fontSize: 13 },
    error: { color: colors.down, fontSize: 14 },
  });
