import { layout, type MobileColors } from '@homora/design-tokens';
import {
  DEVICE_RANGES,
  type DeviceIncident,
  type DeviceRange,
  type DeviceServiceDetail,
} from '@homora/device-contract';
import { StyleSheet, Text, View } from 'react-native';
import { useDeviceAnswer } from '../../data/useDeviceAnswer';
import { formatTime, t } from '../../i18n/i18n';
import { failureKey, type MessageKey } from '../../i18n/messages';
import { Button, Choices } from '../../ui/components';
import { useStyles } from '../../ui/theme';
import { Availability } from './Availability';
import { duration } from './detail-view';

const RANGE_LABELS: Record<DeviceRange, MessageKey> = {
  '24h': 'range24h',
  '7d': 'range7d',
  '30d': 'range30d',
};

/** An outage open in a saved answer was open then, and may be over since. */
function Outage({ incident, saved }: { incident: DeviceIncident; saved: boolean }) {
  const styles = useStyles(makeStyles);
  const { startedAt, endedAt } = incident;
  return (
    <View accessible style={[styles.outage, endedAt === null && styles.openOutage]}>
      <Text style={styles.text}>{formatTime(startedAt)}</Text>
      <Text style={endedAt === null ? styles.error : styles.muted}>
        {endedAt === null
          ? t(saved ? 'openThen' : 'ongoing')
          : duration(Date.parse(endedAt) - Date.parse(startedAt), t)}
      </Text>
    </View>
  );
}

/** The period to look at, how available the service was in it and the outages. */
export function ServiceDetailHistory({
  range,
  onRange,
  detail,
}: {
  range: DeviceRange;
  onRange: (range: DeviceRange) => void;
  detail: ReturnType<typeof useDeviceAnswer<DeviceServiceDetail>>;
}) {
  const styles = useStyles(makeStyles);
  return (
    <>
      <Choices
        label={t('period')}
        options={DEVICE_RANGES.map((value) => ({ value, label: t(RANGE_LABELS[value]) }))}
        value={range}
        onChange={onRange}
      />
      {detail.failure ? (
        <View style={styles.section}>
          <Text accessibilityLiveRegion="polite" style={styles.error}>
            {t(detail.failure === 'not-found' ? 'serviceGone' : failureKey[detail.failure])}
          </Text>
          <Button variant="outline" label={t('refresh')} onPress={detail.retry} />
        </View>
      ) : null}
      {detail.savedAt === null ? null : (
        <Text accessibilityLiveRegion="polite" style={styles.saved}>
          {t('savedHistory', { time: formatTime(new Date(detail.savedAt).toISOString()) })}
        </Text>
      )}
      {detail.value ? (
        <>
          <Availability detail={detail.value} savedAt={detail.savedAt} />
          <View style={styles.section}>
            <Text accessibilityRole="header" style={styles.heading}>
              {t('incidents')}
            </Text>
            {detail.value.incidents.length === 0 ? (
              <Text style={styles.muted}>{t('noIncidents')}</Text>
            ) : (
              detail.value.incidents.map((incident) => (
                <Outage incident={incident} key={incident.id} saved={detail.savedAt !== null} />
              ))
            )}
          </View>
        </>
      ) : detail.failure ? (
        <Text style={styles.muted}>{t(range === '30d' ? 'monthNotKept' : 'nothingSaved')}</Text>
      ) : (
        <Text style={styles.muted}>{t('loading')}</Text>
      )}
    </>
  );
}

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    section: { gap: layout.spacing.sm },
    heading: {
      color: colors.muted,
      fontSize: 13,
      fontFamily: layout.font.nativeDisplay,
    },
    text: {
      color: colors.ink,
      fontSize: layout.type.body,
      fontFamily: layout.font.nativeSansSemiBold,
    },
    muted: {
      color: colors.muted,
      fontSize: 13,
      fontFamily: layout.font.nativeSansMedium,
    },
    error: {
      color: colors.down,
      fontSize: 13.5,
      fontFamily: layout.font.nativeSansBold,
    },
    saved: {
      color: colors.warn,
      fontSize: 13.5,
      fontFamily: layout.font.nativeSansSemiBold,
    },
    outage: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: layout.spacing.sm,
      paddingHorizontal: layout.spacing.lg,
      paddingVertical: 14,
      borderRadius: layout.radius.xxl,
      backgroundColor: colors.card,
    },
    openOutage: { backgroundColor: colors.downSoft },
  });
