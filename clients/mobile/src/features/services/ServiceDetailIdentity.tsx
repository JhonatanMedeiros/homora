import { layout, type MobileColors } from '@homora/design-tokens';
import type { DeviceServiceStatus } from '@homora/device-contract';
import { StyleSheet, Text, View } from 'react-native';
import { formatTime, t } from '../../i18n/i18n';
import { Button } from '../../ui/components';
import { ServiceIcon } from '../../ui/service-icon';
import { ServiceStatusPill } from '../../ui/StatusPill';
import { useStyles } from '../../ui/theme';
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
  const styles = useStyles(makeStyles);
  return (
    <>
      <View style={styles.identity}>
        <ServiceIcon
          name={service.name}
          size={76}
          source={iconSource(service.icon, service.name, serverUrl)}
        />
        <Text accessibilityRole="header" style={styles.title}>
          {service.name}
        </Text>
        {service.url ? (
          <Text numberOfLines={1} selectable style={styles.address}>
            {service.url}
          </Text>
        ) : null}
        <ServiceStatusPill
          service={service}
          label={[
            stateText(service, t, formatTime, stale),
            service.latencyMs === null ? null : `${service.latencyMs} ms`,
          ]
            .filter(Boolean)
            .join(' · ')}
        />
      </View>
      {service.url ? (
        <Button label={t('openService')} onPress={() => openAddress(service.url ?? '')} />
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

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    identity: {
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: layout.spacing.lg,
      paddingVertical: 20,
      borderRadius: layout.radius.card,
      backgroundColor: colors.card,
    },
    title: {
      color: colors.ink,
      fontSize: layout.type.title,
      fontFamily: layout.font.nativeDisplayBlack,
      letterSpacing: -0.4,
      textAlign: 'center',
    },
    address: {
      color: colors.muted,
      fontSize: layout.type.caption,
      fontFamily: layout.font.nativeMono,
    },
    section: { gap: layout.spacing.sm },
    heading: {
      color: colors.muted,
      fontSize: 13,
      fontFamily: layout.font.nativeDisplay,
    },
  });
