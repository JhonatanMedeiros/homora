import { layout, type MobileColors } from '@homora/design-tokens';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { ServiceView } from '../../data/preference-values';
import { t } from '../../i18n/i18n';
import type { MessageKey } from '../../i18n/messages';
import { Choices } from '../../ui/components';
import { ListIcon, SearchIcon, ServicesIcon } from '../../ui/icons';
import { useStyles, useTheme } from '../../ui/theme';
import { FILTERS, type Filter } from './cards';

const FILTER_LABELS: Record<Filter, MessageKey> = {
  all: 'filterAll',
  attention: 'attention',
  favorites: 'filterFavorites',
};

/** The search, the filters and the choice between a list and a grid. */
export function ServiceFilters({
  query,
  filter,
  view,
  onQuery,
  onFilter,
  onView,
}: {
  query: string;
  filter: Filter;
  view: ServiceView;
  onQuery: (query: string) => void;
  onFilter: (filter: Filter) => void;
  onView: (view: ServiceView) => void;
}) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  // The button shows the layout it switches to.
  const Next = view === 'list' ? ServicesIcon : ListIcon;
  return (
    <>
      <Text accessibilityRole="header" style={styles.section}>
        {t('allServices')}
      </Text>
      <View style={styles.searchPill}>
        <SearchIcon color={colors.muted} size={18} />
        <TextInput
          accessibilityLabel={t('search')}
          autoCapitalize="none"
          autoCorrect={false}
          inputMode="search"
          placeholder={t('search')}
          placeholderTextColor={colors.muted}
          style={styles.searchInput}
          value={query}
          onChangeText={onQuery}
        />
      </View>
      <View style={styles.filters}>
        <View style={styles.choices}>
          <Choices
            label={t('filter')}
            options={FILTERS.map((value) => ({ value, label: t(FILTER_LABELS[value]) }))}
            value={filter}
            onChange={onFilter}
          />
        </View>
        <Pressable
          accessibilityLabel={t(view === 'list' ? 'showGrid' : 'showList')}
          accessibilityRole="button"
          onPress={() => onView(view === 'list' ? 'grid' : 'list')}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          <Next color={colors.ink} size={19} />
        </Pressable>
      </View>
    </>
  );
}

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    section: {
      color: colors.muted,
      fontSize: 13,
      fontFamily: layout.font.nativeDisplay,
      marginTop: layout.spacing.xs,
    },
    searchPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      minHeight: layout.control.touch,
      paddingHorizontal: layout.spacing.lg,
      borderRadius: layout.radius.pill,
      backgroundColor: colors.card,
    },
    searchInput: {
      flex: 1,
      minHeight: layout.control.touch,
      color: colors.ink,
      fontSize: layout.type.body,
      fontFamily: layout.font.nativeSansMedium,
    },
    filters: { flexDirection: 'row', alignItems: 'center', gap: layout.spacing.sm },
    choices: { flex: 1 },
    button: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: layout.radius.pill,
      backgroundColor: colors.card,
    },
    pressed: { opacity: 0.65 },
  });
