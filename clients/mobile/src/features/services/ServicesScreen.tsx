import type { DeviceHeartbeat, DeviceServiceStatus } from '@homora/device-contract';
import { layout, type MobileColors } from '@homora/design-tokens';
import { useState } from 'react';
import {
  RefreshControl,
  SectionList,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useServer } from '../../data/ServerProvider';
import { failureText, t } from '../../i18n/i18n';
import { DOCK_CLEARANCE, useStyles, useTheme } from '../../ui/theme';
import {
  attentionFirst,
  cardGroups,
  favoriteIds,
  favoriteServices,
  rows,
  type Filter,
} from './cards';
import { ServicesHeader } from './ServicesHeader';
import { HeartbeatRow, ServicesRow } from './ServicesRow';
import { useServiceView } from './useServiceView';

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
  const [view, changeView] = useServiceView();
  const columns = view === 'list' ? 1 : columnsFor(width, fontScale);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>(initialFilter);
  const error = failure ? failureText(failure) : '';

  const services = status?.services ?? [];
  const chosen = favoriteIds(services, favorites);
  const serverUrl = connection?.url ?? '';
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
      // The lines of a list touch, so that each group reads as one card.
      contentContainerStyle={[styles.screen, view === 'list' && styles.joined]}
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
      renderItem={({ item, index, section }) =>
        item.kind === 'heartbeat' ? (
          <View style={view === 'list' && styles.spaced}>
            <HeartbeatRow
              heartbeat={item.item}
              serviceName={services.find((service) => service.id === item.item.serviceId)?.name}
            />
          </View>
        ) : (
          <ServicesRow
            row={item.items}
            columns={columns}
            view={view}
            first={index === 0}
            last={index === section.data.length - 1}
            serverUrl={serverUrl}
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
          attention={attentionFirst(services)}
          favorites={favoriteServices(services, favorites)}
          serverUrl={serverUrl}
          view={view}
          onView={changeView}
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

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    screen: {
      padding: layout.spacing.lg,
      paddingBottom: DOCK_CLEARANCE,
      gap: 10,
    },
    joined: { gap: 0 },
    spaced: { marginBottom: layout.spacing.sm },
    section: {
      color: colors.muted,
      fontSize: 13,
      fontFamily: layout.font.nativeDisplay,
      marginTop: layout.spacing.lg,
      marginBottom: layout.spacing.sm,
    },
    empty: {
      color: colors.muted,
      fontSize: 14,
      fontFamily: layout.font.nativeSansMedium,
      marginTop: layout.spacing.md,
    },
  });
