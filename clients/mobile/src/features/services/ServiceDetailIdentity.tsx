import { layout, type NativeColors } from '@homora/design-tokens';
import type { DeviceServiceStatus } from '@homora/device-contract';
import { StyleSheet, Text, View } from 'react-native';
import { formatTime, t } from '../../i18n/i18n';
import { Button } from '../../ui/components';
import { ServiceIcon } from '../../ui/service-icon';
import { statusColor } from '../../ui/status-color';
import { useStyles, useTheme } from '../../ui/theme';
import { iconSource } from './icon-source';
import { openAddress } from './open-address';
import { stateText } from './view';

/** Who the service is, how it is doing, and the addresses it can be opened at. */
export function ServiceDetailIdentity({
  service,
  serverUrl,
  stale,
}: {
  stale: boolean;
  service: DeviceServiceStatus;
  /** The Homora address the icon is fetched from. */
  serverUrl: string;
}) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  return (
    <>
      <View style={styles.identity}>
        <ServiceIcon
          name={service.name}
          source={iconSource(service.icon, service.name, serverUrl)}
        />
        <View style={styles.names}>
          <Text accessibilityRole="header" style={styles.title}>
            {service.name}
          </Text>
          <Text style={[styles.state, { color: statusColor(colors, service) }]}>
            {stateText(service, t, formatTime, stale)}
          </Text>
        </View>
      </View>
      {service.url ? (
        <View style={styles.section}>
          <Button label={t('openService')} onPress={() => openAddress(service.url ?? '')} />
          <Text selectable style={styles.muted}>
            {service.url}
          </Text>
        </View>
      ) : null}
      {service.links.length > 0 ? (
        <View style={styles.section}>
          <Text accessibilityRole="header" style={styles.heading}>
            {t('links')}
          </Text>
          {service.links.map((link) => (
            <Button
              key={`${link.name}:${link.url}`}
              variant="outline"
              label={[link.name || link.url, link.type].filter(Boolean).join(' · ')}
              onPress={() => openAddress(link.url)}
            />
          ))}
        </View>
      ) : null}
    </>
  );
}

const makeStyles = (colors: NativeColors) =>
  StyleSheet.create({
    identity: { flexDirection: 'row', alignItems: 'center', gap: layout.spacing.md },
    names: { flex: 1 },
    title: { color: colors.ink, fontSize: layout.type.title, fontWeight: '600' },
    state: { fontSize: layout.type.body },
    section: { gap: layout.spacing.sm },
    heading: { color: colors.muted, fontSize: layout.type.body, fontWeight: '500' },
    muted: { color: colors.muted, fontSize: 13 },
  });
