import { layout, type NativeColors } from '@homora/design-tokens';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Pressable,
  RefreshControl,
  SectionList,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useServer } from '../../data/ServerProvider';
import { formatTime, t } from '../../i18n/i18n';
import { failureKey, type MessageKey } from '../../i18n/messages';
import { Choices, Input } from '../../ui/components';
import { RefreshIcon } from '../../ui/icons';
import { useStyles, useTheme } from '../../ui/theme';
import { UpdateNotice } from '../updates/UpdateNotice';
import { useUpdate } from '../updates/useUpdate';
import { cardGroups, favoriteIds, FILTERS, rows, type Filter } from './cards';
import { ServiceCard } from './ServiceCard';
import { StatusSummary } from './StatusSummary';

const FILTER_LABELS: Record<Filter, MessageKey> = {
  all: 'filterAll',
  attention: 'attention',
  favorites: 'filterFavorites',
};

/** Two cards side by side only while each still has room for its text. */
const columnsFor = (width: number, fontScale: number) => (width / fontScale < 320 ? 1 : 2);

export function ServicesScreen() {
  const { connection, status, failure, favorites, refresh } = useServer();
  const router = useRouter();
  const update = useUpdate();
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const { width, fontScale } = useWindowDimensions();
  const columns = columnsFor(width, fontScale);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const error = failure ? t(failureKey[failure]) : '';

  const services = status?.services ?? [];
  const chosen = favoriteIds(services, favorites);
  const groups = status ? cardGroups(status, { query, filter, favorites: chosen }) : [];
  const sections = groups.map((group) => ({
    key: String(group.id),
    // A lone list of ungrouped services needs no heading.
    title: group.name ?? (groups.length > 1 ? t('otherGroup') : null),
    data: rows(group.services, columns),
  }));

  async function pull() {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }

  return (
    <SectionList
      sections={sections}
      keyExtractor={(row) => row.map((service) => service.id).join('-')}
      contentContainerStyle={styles.screen}
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      stickySectionHeadersEnabled={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColor={colors.ember}
          colors={[colors.ember]}
          progressBackgroundColor={colors.card}
          onRefresh={pull}
        />
      }
      renderItem={({ item }) => (
        <View style={styles.row}>
          {item.map((service) => (
            <ServiceCard
              key={service.id}
              serverUrl={connection?.url ?? ''}
              service={service}
              onShow={() => router.push(`/service/${service.id}`)}
            />
          ))}
          {/* Keeps the last card of an odd group as wide as the others. */}
          {item.length < columns ? <View style={styles.gap} /> : null}
        </View>
      )}
      renderSectionHeader={({ section }) =>
        section.title ? (
          <Text accessibilityRole="header" style={styles.section}>
            {section.title}
          </Text>
        ) : null
      }
      ListHeaderComponent={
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
              onPress={() => void pull()}
              style={styles.refresh}
            >
              <RefreshIcon color={colors.ink} size={22} />
            </Pressable>
          </View>
          {update.release && !update.dismissed ? (
            <UpdateNotice release={update.release} onClose={update.dismiss} />
          ) : null}
          {error ? (
            <Text accessibilityLiveRegion="polite" style={styles.error}>
              {error}
              {status ? ` ${t('stale', { time: formatTime(status.generatedAt) })}` : ''}
            </Text>
          ) : null}
          {status ? (
            <>
              <StatusSummary status={status} />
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
                onChangeText={setQuery}
              />
              <Choices
                label={t('filter')}
                options={FILTERS.map((value) => ({ value, label: t(FILTER_LABELS[value]) }))}
                value={filter}
                onChange={setFilter}
              />
            </>
          ) : error ? null : (
            <Text style={styles.muted}>{t('loading')}</Text>
          )}
        </View>
      }
      ListEmptyComponent={
        services.length > 0 ? <Text style={styles.empty}>{t('noMatch')}</Text> : undefined
      }
    />
  );
}

const makeStyles = (colors: NativeColors) =>
  StyleSheet.create({
    screen: { padding: layout.spacing.lg, gap: layout.spacing.sm },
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
    section: { color: colors.muted, fontSize: 14, fontWeight: '500', marginTop: 8 },
    row: { flexDirection: 'row', gap: layout.spacing.sm },
    gap: { flex: 1 },
    empty: { color: colors.muted, fontSize: 14, marginTop: layout.spacing.md },
  });
