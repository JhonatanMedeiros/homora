import { type MobileColors } from '@homora/design-tokens';
import type { DeviceServiceStatus } from '@homora/device-contract';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { serviceTone } from '../../ui/status-color';
import { useStyles } from '../../ui/theme';
import { balancedWidth } from './view';

/** Past this many services the windows get smaller, so the house stays a glance. */
const CROWDED = 60;
const GAP = 5;

/**
 * The house at night: one window per service, lit while it is online. Each state has its own shape
 * as well as its own color. Decorative: the headline and the figures beside it say the same.
 */
export function WindowStrip({ services }: { services: readonly DeviceServiceStatus[] }) {
  const styles = useStyles(makeStyles);
  const crowded = services.length > CROWDED;
  const size = crowded ? styles.small : styles.large;
  const [available, setAvailable] = useState(0);
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      onLayout={(event) => setAvailable(event.nativeEvent.layout.width)}
    >
      <View
        style={[
          styles.strip,
          available > 0 && {
            maxWidth: balancedWidth(services.length, available, crowded ? 10 : 14, GAP),
          },
        ]}
      >
        {services.map((service) => {
          const tone = serviceTone(service);
          return (
            <View key={service.id} style={[styles.window, size, styles[tone]]}>
              {tone === 'down' ? <View style={styles.crossed} /> : null}
            </View>
          );
        })}
      </View>
    </View>
  );
}

// High-contrast window accents tuned for the dark hero anchor card.
const HERO_DOWN = '#ff6b68';
const HERO_WARN = '#f3cd52';

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    strip: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
    window: {
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 5,
      overflow: 'hidden',
    },
    large: { width: 14, height: 14 },
    small: { width: 10, height: 10, borderRadius: 3 },
    up: { backgroundColor: colors.ember },
    slow: { backgroundColor: HERO_WARN },
    // An empty window, crossed out.
    down: { borderWidth: 1.8, borderColor: HERO_DOWN },
    crossed: {
      width: 20,
      height: 1.8,
      backgroundColor: HERO_DOWN,
      transform: [{ rotate: '-45deg' }],
    },
    unknown: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.heroMuted },
    maintenance: {
      borderWidth: 1.5,
      borderColor: colors.ember,
      backgroundColor: colors.heroPill,
    },
  });
