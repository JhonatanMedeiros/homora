import { layout, type NativeColors } from '@homora/design-tokens';
import { useState } from 'react';
import { RefreshControl, SectionList, StyleSheet, Text, useWindowDimensions } from 'react-native';
import { useServer } from '../../data/ServerProvider';
import { t } from '../../i18n/i18n';
import { failureKey } from '../../i18n/messages';
import { useStyles, useTheme } from '../../ui/theme';
import { cardGroups, favoriteIds, rows, type Filter } from './cards';
import { ServicesHeader } from './ServicesHeader';
import { ServicesRow } from './ServicesRow';

/** Two cards side by side only while each still has room for its text. */
const columnsFor = (width: number, fontScale: number) => (width / fontScale < 320 ? 1 : 2);

export function ServicesScreen() {
  const { connection, status, failure, favorites, refresh } = useServer();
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
        <ServicesRow row={item} columns={columns} serverUrl={connection?.url ?? ''} />
      )}
      renderSectionHeader={({ section }) =>
        section.title ? (
          <Text accessibilityRole="header" style={styles.section}>
            {section.title}
          </Text>
        ) : null
      }
      ListHeaderComponent={
        <ServicesHeader
          status={status}
          error={error}
          query={query}
          filter={filter}
          onQuery={setQuery}
          onFilter={setFilter}
          onRefresh={() => void pull()}
        />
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
