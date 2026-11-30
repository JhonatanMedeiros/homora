import { layout, type NativeColors } from '@homora/design-tokens';
import { DEVICE_RANGES, type DeviceIncident, type DeviceRange } from '@homora/device-contract';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useServer } from '../../data/ServerProvider';
import { fetchServiceDetail } from '../../data/api';
import { useDeviceAnswer } from '../../data/useDeviceAnswer';
import { formatTime, t } from '../../i18n/i18n';
import { failureKey, type MessageKey } from '../../i18n/messages';
import { Button, Choices } from '../../ui/components';
import { BackIcon, StarIcon } from '../../ui/icons';
import { ServiceIcon } from '../../ui/service-icon';
import { statusColor } from '../../ui/status-color';
import { useStyles, useTheme } from '../../ui/theme';
import { Availability } from './Availability';
import { favoriteIds, toggleFavorite } from './cards';
import { duration } from './detail-view';
import { iconSource } from './icon-source';
import { openAddress } from './open-address';
import { stateText } from './view';

const RANGE_LABELS: Record<DeviceRange, MessageKey> = {
  '24h': 'range24h',
  '7d': 'range7d',
  '30d': 'range30d',
};

function Outage({ incident }: { incident: DeviceIncident }) {
  const styles = useStyles(makeStyles);
  const { startedAt, endedAt } = incident;
  return (
    <View accessible style={[styles.outage, endedAt === null && styles.openOutage]}>
      <Text style={styles.text}>{formatTime(startedAt)}</Text>
      <Text style={endedAt === null ? styles.error : styles.muted}>
        {endedAt === null ? t('ongoing') : duration(Date.parse(endedAt) - Date.parse(startedAt), t)}
      </Text>
    </View>
  );
}

export function ServiceDetailScreen({ id }: { id: number }) {
  const { connection, status, failure, favorites, setFavorites, refresh } = useServer();
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const router = useRouter();
  const [range, setRange] = useState<DeviceRange>('24h');
  const [refreshing, setRefreshing] = useState(false);
  const service = status?.services.find((item) => item.id === id);
  const supported = status?.features.includes('service-detail') ?? false;
  const detail = useDeviceAnswer(
    `${id}:${range}`,
    supported && service ? (to) => fetchServiceDetail(to, id, range) : null,
  );
  const { retry } = detail;
  const favorite = favoriteIds(status?.services ?? [], favorites).has(id);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  async function pull() {
    setRefreshing(true);
    retry();
    await refresh();
    setRefreshing(false);
  }

  return (
    <ScrollView
      contentContainerStyle={styles.screen}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColor={colors.ember}
          colors={[colors.ember]}
          progressBackgroundColor={colors.card}
          onRefresh={pull}
        />
      }
    >
      <View style={styles.top}>
        <Pressable
          accessibilityLabel={t('back')}
          accessibilityRole="button"
          onPress={back}
          style={styles.square}
        >
          <BackIcon color={colors.ink} size={22} />
        </Pressable>
        {service ? (
          <Pressable
            accessibilityLabel={t(favorite ? 'removeFavorite' : 'addFavorite', {
              name: service.name,
            })}
            accessibilityRole="button"
            accessibilityState={{ selected: favorite }}
            onPress={() => setFavorites(toggleFavorite(status?.services ?? [], favorites, id))}
            style={[styles.favorite, favorite && styles.chosen]}
          >
            <StarIcon color={favorite ? colors.ember : colors.muted} filled={favorite} size={18} />
            <Text style={styles.text}>{t('favorite')}</Text>
          </Pressable>
        ) : null}
      </View>
      {failure ? (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          {t(failureKey[failure])}
          {status ? ` ${t('stale', { time: formatTime(status.generatedAt) })}` : ''}
        </Text>
      ) : null}
      {service ? (
        <>
          <View style={styles.identity}>
            <ServiceIcon
              name={service.name}
              source={iconSource(service.icon, service.name, connection?.url ?? '')}
            />
            <View style={styles.names}>
              <Text accessibilityRole="header" style={styles.title}>
                {service.name}
              </Text>
              <Text style={[styles.state, { color: statusColor(colors, service) }]}>
                {stateText(service, t, formatTime)}
              </Text>
            </View>
          </View>
          {service.url ? (
            <View style={styles.open}>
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
          {supported ? (
            <>
              <Choices
                label={t('period')}
                options={DEVICE_RANGES.map((value) => ({ value, label: t(RANGE_LABELS[value]) }))}
                value={range}
                onChange={setRange}
              />
              {detail.failure ? (
                <View style={styles.section}>
                  <Text accessibilityLiveRegion="polite" style={styles.error}>
                    {t(detail.failure === 'not-found' ? 'serviceGone' : failureKey[detail.failure])}
                  </Text>
                  <Button variant="outline" label={t('refresh')} onPress={retry} />
                </View>
              ) : null}
              {detail.value ? (
                <>
                  <Availability detail={detail.value} />
                  <View style={styles.section}>
                    <Text accessibilityRole="header" style={styles.heading}>
                      {t('incidents')}
                    </Text>
                    {detail.value.incidents.length === 0 ? (
                      <Text style={styles.muted}>{t('noIncidents')}</Text>
                    ) : (
                      detail.value.incidents.map((incident) => (
                        <Outage incident={incident} key={incident.id} />
                      ))
                    )}
                  </View>
                </>
              ) : detail.failure ? null : (
                <Text style={styles.muted}>{t('loading')}</Text>
              )}
            </>
          ) : (
            <Text style={styles.muted}>{t('detailUnavailable')}</Text>
          )}
        </>
      ) : (
        <Text style={styles.muted}>{t(status ? 'serviceGone' : 'loading')}</Text>
      )}
    </ScrollView>
  );
}

const makeStyles = (colors: NativeColors) =>
  StyleSheet.create({
    screen: { padding: layout.spacing.lg, gap: layout.spacing.md },
    top: { flexDirection: 'row', justifyContent: 'space-between', gap: layout.spacing.sm },
    square: {
      width: layout.control.touch,
      height: layout.control.touch,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: layout.radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    favorite: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: layout.spacing.sm,
      minHeight: layout.control.touch,
      paddingHorizontal: layout.spacing.md,
      borderRadius: layout.radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    chosen: { borderColor: colors.ember },
    identity: { flexDirection: 'row', alignItems: 'center', gap: layout.spacing.md },
    names: { flex: 1 },
    title: { color: colors.ink, fontSize: layout.type.title, fontWeight: '600' },
    state: { fontSize: layout.type.body },
    open: { gap: layout.spacing.sm },
    section: { gap: layout.spacing.sm },
    heading: { color: colors.muted, fontSize: layout.type.body, fontWeight: '500' },
    text: { color: colors.ink, fontSize: layout.type.body },
    muted: { color: colors.muted, fontSize: 13 },
    error: { color: colors.down, fontSize: 14 },
    outage: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: layout.spacing.sm,
      padding: layout.spacing.md,
      borderRadius: layout.radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    openOutage: { borderColor: colors.down },
  });
