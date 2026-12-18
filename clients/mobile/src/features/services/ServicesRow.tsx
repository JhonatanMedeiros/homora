import { layout } from '@homora/design-tokens';
import type { DeviceServiceStatus } from '@homora/device-contract';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import type { ServiceView } from '../../data/preference-values';
import { ServiceCard } from './ServiceCard';
import { ServiceListItem } from './ServiceListItem';
export { HeartbeatRow } from './HeartbeatRow';

/** One line of a list, or one row of cards whose last keeps the width of the others. */
export function ServicesRow({
  row,
  columns,
  view,
  first,
  last,
  serverUrl,
  stale,
}: {
  row: DeviceServiceStatus[];
  columns: number;
  view: ServiceView;
  /** Where the row sits in its group. */
  first: boolean;
  last: boolean;
  serverUrl: string;
  stale: boolean;
}) {
  const router = useRouter();
  const [lone] = row;
  if (view === 'list' && lone)
    return (
      <ServiceListItem
        first={first}
        last={last}
        service={lone}
        serverUrl={serverUrl}
        stale={stale}
        onShow={() => router.push(`/service/${lone.id}`)}
      />
    );
  return (
    <View style={styles.row}>
      {row.map((service) => (
        <ServiceCard
          key={service.id}
          serverUrl={serverUrl}
          service={service}
          stale={stale}
          onShow={() => router.push(`/service/${service.id}`)}
        />
      ))}
      {/* Keeps the last card of an odd group as wide as the others. */}
      {row.length < columns ? <View style={styles.gap} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: layout.spacing.sm },
  gap: { flex: 1 },
});
