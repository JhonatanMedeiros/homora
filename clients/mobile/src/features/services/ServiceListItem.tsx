import { layout, type NativeColors } from '@homora/design-tokens';
import type { DeviceServiceStatus } from '@homora/device-contract';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatTime, t } from '../../i18n/i18n';
import { OpenIcon } from '../../ui/icons';
import { ServiceIcon } from '../../ui/service-icon';
import { ServiceStatusPill } from '../../ui/StatusPill';
import { useStyles, useTheme } from '../../ui/theme';
import { iconSource } from './icon-source';
import { openAddress } from './open-address';
import { pillText, stateText } from './view';

/** The host of an address, which says more in a line than the whole address. */
const hostOf = (url: string | null) => (url ? (/^https?:\/\/([^/:]+)/i.exec(url)?.[1] ?? '') : '');

/** One service as a line of a list: what it is, how it is, and a way to open it. */
export function ServiceListItem({
  service,
  serverUrl,
  onShow,
  stale = false,
  first,
  last,
}: {
  service: DeviceServiceStatus;
  serverUrl: string;
  onShow: () => void;
  stale?: boolean;
  /** Where the line sits in its group, which rounds the group's corners. */
  first: boolean;
  last: boolean;
}) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const state = stateText(service, t, formatTime, stale);
  const latency = service.latencyMs === null ? null : `${service.latencyMs} ms`;
  const detail = stale || service.downSince ? state : hostOf(service.url);
  const { url } = service;
  return (
    <View style={[styles.item, first && styles.first, last && styles.last, !first && styles.rule]}>
      <Pressable
        accessibilityLabel={[service.name, state, latency].filter(Boolean).join(', ')}
        accessibilityRole="button"
        onPress={onShow}
        style={({ pressed }) => [styles.body, pressed && styles.pressed]}
      >
        <ServiceIcon
          name={service.name}
          source={iconSource(service.icon, service.name, serverUrl)}
        />
        <View style={styles.names}>
          <Text numberOfLines={1} style={styles.name}>
            {service.name}
          </Text>
          {detail ? (
            <Text numberOfLines={1} style={styles.detail}>
              {detail}
            </Text>
          ) : null}
        </View>
        <ServiceStatusPill service={service} label={pillText(service, t)} />
      </Pressable>
      {url ? (
        <Pressable
          accessibilityHint={t('opensBrowser')}
          accessibilityLabel={t('openNamed', { name: service.name })}
          accessibilityRole="link"
          onPress={() => openAddress(url)}
          style={({ pressed }) => [styles.open, pressed && styles.pressed]}
        >
          <OpenIcon color={colors.muted} size={18} />
        </Pressable>
      ) : (
        <View style={styles.spacer} />
      )}
    </View>
  );
}

const makeStyles = (colors: NativeColors) =>
  StyleSheet.create({
    item: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.card,
      borderLeftWidth: 1,
      borderRightWidth: 1,
      borderColor: colors.border,
    },
    first: {
      borderTopWidth: 1,
      borderTopLeftRadius: layout.radius.xl,
      borderTopRightRadius: layout.radius.xl,
    },
    last: {
      borderBottomWidth: 1,
      borderBottomLeftRadius: layout.radius.xl,
      borderBottomRightRadius: layout.radius.xl,
    },
    // A thin line between neighbours instead of a box around each.
    rule: { borderTopWidth: StyleSheet.hairlineWidth },
    body: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: layout.spacing.md,
      minHeight: 60,
      paddingVertical: layout.spacing.sm,
      paddingLeft: layout.spacing.md,
    },
    pressed: { opacity: 0.6 },
    names: { flex: 1, gap: 2 },
    name: { color: colors.ink, fontSize: 15, fontWeight: '500' },
    detail: { color: colors.muted, fontSize: layout.type.caption },
    open: {
      width: layout.control.touch,
      height: layout.control.touch,
      alignItems: 'center',
      justifyContent: 'center',
    },
    spacer: { width: layout.spacing.md },
  });
