import { layout, type NativeColors } from '@homora/design-tokens';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ServiceView } from '../../data/preference-values';
import { t } from '../../i18n/i18n';
import type { MessageKey } from '../../i18n/messages';
import { Choices, Input } from '../../ui/components';
import { ListIcon, ServicesIcon } from '../../ui/icons';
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
      <Input
        accessibilityLabel={t('search')}
        autoCapitalize="none"
        autoCorrect={false}
        inputMode="search"
        placeholder={t('search')}
        value={query}
        onChangeText={onQuery}
      />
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
          style={styles.button}
        >
          <Next color={colors.ink} size={20} />
        </Pressable>
      </View>
    </>
  );
}

const makeStyles = (colors: NativeColors) =>
  StyleSheet.create({
    section: {
      color: colors.muted,
      fontSize: layout.type.caption,
      fontWeight: '600',
      marginTop: layout.spacing.xs,
    },
    filters: { flexDirection: 'row', alignItems: 'flex-start', gap: layout.spacing.sm },
    choices: { flex: 1 },
    button: {
      width: layout.control.touch,
      height: layout.control.touch,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: layout.radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
  });
