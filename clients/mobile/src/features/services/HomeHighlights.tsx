import { layout } from '@homora/design-tokens';
import type { DeviceServiceStatus } from '@homora/device-contract';
import { StyleSheet, View } from 'react-native';
import { AttentionList } from './AttentionList';
import { FavoritesStrip } from './FavoritesStrip';

/** What the home puts first: the problems, then the favorites. Each only when there is any. */
export function HomeHighlights({
  attention,
  favorites,
  serverUrl,
  stale,
  onSeeAttention,
}: {
  /** Ordered, the most serious first. */
  attention: readonly DeviceServiceStatus[];
  favorites: readonly DeviceServiceStatus[];
  serverUrl: string;
  stale: boolean;
  onSeeAttention: () => void;
}) {
  if (attention.length === 0 && favorites.length === 0) return null;
  return (
    <View style={styles.highlights}>
      {attention.length > 0 ? (
        <AttentionList services={attention} stale={stale} onSeeAll={onSeeAttention} />
      ) : null}
      {favorites.length > 0 ? (
        <FavoritesStrip services={favorites} serverUrl={serverUrl} stale={stale} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ highlights: { gap: layout.spacing.md } });
