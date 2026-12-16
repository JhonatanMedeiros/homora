import { layout } from '@homora/design-tokens';
import type { DeviceServiceStatus } from '@homora/device-contract';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { ServiceCard } from './ServiceCard';
export { HeartbeatRow } from './HeartbeatRow';

/** One row of cards; the last one of an odd row keeps the width of the others. */
export function ServicesRow({
  row,
  columns,
  serverUrl,
  stale,
}: {
  row: DeviceServiceStatus[];
  columns: number;
  serverUrl: string;
  stale: boolean;
}) {
  const router = useRouter();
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
