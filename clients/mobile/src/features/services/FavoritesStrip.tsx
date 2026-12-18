import { layout, type NativeColors } from '@homora/design-tokens';
import type { DeviceServiceStatus } from '@homora/device-contract';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { formatTime, t } from '../../i18n/i18n';
import { ServiceIcon } from '../../ui/service-icon';
import { serviceTone, toneColors } from '../../ui/status-color';
import { ToneMark } from '../../ui/StatusPill';
import { useStyles, useTheme } from '../../ui/theme';
import { iconSource } from './icon-source';
import { stateText } from './view';

/** The favorites as big icons in a row, each with a badge that marks its state. */
export function FavoritesStrip({
  services,
  serverUrl,
  stale,
}: {
  services: readonly DeviceServiceStatus[];
  serverUrl: string;
  stale: boolean;
}) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const router = useRouter();
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.heading}>
        {t('filterFavorites')}
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {services.map((service) => {
          const tone = serviceTone(service);
          const { color } = toneColors(colors, tone);
          return (
            <Pressable
              accessibilityLabel={`${service.name}, ${stateText(service, t, formatTime, stale)}`}
              accessibilityRole="button"
              key={service.id}
              onPress={() => router.push(`/service/${service.id}`)}
              style={({ pressed }) => [styles.item, pressed && styles.pressed]}
            >
              <View>
                <ServiceIcon
                  name={service.name}
                  size={52}
                  source={iconSource(service.icon, service.name, serverUrl)}
                />
                <View style={[styles.badge, { backgroundColor: color }]}>
                  <ToneMark tone={tone} color={colors.card} size={10} />
                </View>
              </View>
              <Text numberOfLines={1} style={styles.name}>
                {service.name}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const makeStyles = (colors: NativeColors) =>
  StyleSheet.create({
    section: { gap: layout.spacing.sm },
    heading: { color: colors.muted, fontSize: layout.type.caption, fontWeight: '600' },
    row: { gap: layout.spacing.xs },
    item: { width: 76, alignItems: 'center', gap: 6, paddingVertical: layout.spacing.xs },
    pressed: { opacity: 0.6 },
    badge: {
      position: 'absolute',
      right: -4,
      bottom: -4,
      width: 18,
      height: 18,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 9,
      borderWidth: 2,
      borderColor: colors.background,
    },
    name: { color: colors.ink, fontSize: layout.type.caption, maxWidth: 72 },
  });
