import type { DeviceHeartbeat, DeviceServiceStatus } from '@homora/device-contract';
import { layout, type NativeColors } from '@homora/design-tokens';
import { useState } from 'react';
import { RefreshControl, SectionList, StyleSheet, Text, useWindowDimensions } from 'react-native';
import { useServer } from '../../data/ServerProvider';
import { t } from '../../i18n/i18n';
import { failureKey } from '../../i18n/messages';
import { useStyles, useTheme } from '../../ui/theme';
import { cardGroups, favoriteIds, rows, type Filter } from './cards';
import { ServicesHeader } from './ServicesHeader';
import { HeartbeatRow, ServicesRow } from './ServicesRow';

/** Two cards side by side only while each still has room for its text. */
const columnsFor = (width: number, fontScale: number) => (width / fontScale < 320 ? 1 : 2);

type ScreenRow =
  | { kind: 'services'; items: DeviceServiceStatus[] }
  | { kind: 'heartbeat'; item: DeviceHeartbeat };

export function ServicesScreen({
  otherServer = false,
  initialFilter = 'all',
}: {
  /** A widget, shortcut or notification of another server led here. */
  otherServer?: boolean;
  /** What a shortcut asked to see. */
  initialFilter?: Filter;
}) {
  const { connection, status, failure, stale, favorites, refresh } = useServer();
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const { width, fontScale } = useWindowDimensions();
  const columns = columnsFor(width, fontScale);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>(initialFilter);
  const error = failure ? t(failureKey[failure]) : '';

  const services = status?.services ?? [];
  const chosen = favoriteIds(services, favorites);
  const groups = status ? cardGroups(status, { query, filter, favorites: chosen }) : [];
  const sections = groups.map((group) => ({
    key: String(group.id),
    // A lone list of ungrouped services needs no heading.
    title: group.name ?? (groups.length > 1 ? t('otherGroup') : null),
    data: rows(group.services, columns).map((items): ScreenRow => ({ kind: 'services', items })),
  }));

  const heartbeats = (status?.heartbeats ?? []).filter(
    (heartbeat) =>
      heartbeat.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()) &&
      (filter === 'all' ||
        (filter === 'attention' && heartbeat.status !== 'available') ||
        (filter === 'favorites' &&
          heartbeat.serviceId !== undefined &&
          heartbeat.serviceId !== null &&
          chosen.has(heartbeat.serviceId))),
  );
  if (heartbeats.length > 0)
    sections.push({
      key: 'heartbeats',
      title: t('heartbeats'),
      data: heartbeats.map((item): ScreenRow => ({ kind: 'heartbeat', item })),
    });

  async function pull() {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }

  return (
    <SectionList
      sections={sections}
      keyExtractor={(row) =>
        row.kind === 'heartbeat'
          ? `heartbeat-${row.item.id}`
          : row.items.map((service) => service.id).join('-')
      }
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
      renderItem={({ item }) =>
        item.kind === 'heartbeat' ? (
          <HeartbeatRow
            heartbeat={item.item}
            serviceName={services.find((service) => service.id === item.item.serviceId)?.name}
          />
        ) : (
          <ServicesRow
            row={item.items}
            columns={columns}
            serverUrl={connection?.url ?? ''}
            stale={stale}
          />
        )
      }
      renderSectionHeader={({ section }) =>
        section.title ? (
          <Text accessibilityRole="header" style={styles.section}>
            {section.title}
          </Text>
        ) : null
      }
      ListHeaderComponent={
        <ServicesHeader
          notice={otherServer ? t('otherServerLink') : ''}
          status={status}
          error={error}
          stale={stale}
          query={query}
          filter={filter}
          onQuery={setQuery}
          onFilter={setFilter}
          onRefresh={() => void pull()}
        />
      }
      ListEmptyComponent={
        services.length > 0 || (status?.heartbeats?.length ?? 0) > 0 ? (
          <Text style={styles.empty}>{t('noMatch')}</Text>
        ) : undefined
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
