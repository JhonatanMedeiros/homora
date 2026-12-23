import { layout, type MobileColors } from '@homora/design-tokens';
import type { DeviceIncidents } from '@homora/device-contract';
import { StyleSheet, Text } from 'react-native';
import { formatDay, formatTime, t } from '../../i18n/i18n';
import { useStyles } from '../../ui/theme';
import { Entry, Outage, Section } from './IncidentEntries';
import { timeline } from './timeline';

/** Open outages, maintenance and the days that had outages, newest first. */
export function IncidentTimeline({ value, saved }: { value: DeviceIncidents; saved: boolean }) {
  const styles = useStyles(makeStyles);
  const view = timeline(value);
  const empty =
    view.open.length + view.days.length + view.current.length + view.scheduled.length === 0;
  return (
    <>
      {view.open.length > 0 ? (
        <Section title={t('openOutages')}>
          {view.open.map((incident) => (
            <Outage incident={incident} key={incident.id} saved={saved} />
          ))}
        </Section>
      ) : null}
      {view.current.length > 0 ? (
        <Section title={t('maintenanceNow')}>
          {view.current.map((item) => (
            <Entry
              detail={t('until', { time: formatTime(item.endsAt) })}
              key={item.id}
              name={item.serviceName}
              serviceId={item.serviceId}
              tone="maintenance"
            />
          ))}
        </Section>
      ) : null}
      {view.scheduled.length > 0 ? (
        <Section title={t('maintenanceNext')}>
          {view.scheduled.map((item) => (
            <Entry
              detail={`${formatTime(item.startsAt)} – ${formatTime(item.endsAt)}`}
              key={item.id}
              name={item.serviceName}
              serviceId={item.serviceId}
              tone="maintenance"
            />
          ))}
        </Section>
      ) : null}
      {view.days.map(({ day, incidents }) => (
        <Section key={day} title={formatDay(day)}>
          {incidents.map((incident) => (
            <Outage incident={incident} key={incident.id} saved={saved} />
          ))}
        </Section>
      ))}
      {empty ? (
        <Text style={styles.muted}>{t('nothingHappened', { days: value.days })}</Text>
      ) : null}
      {value.truncated ? <Text style={styles.muted}>{t('truncated')}</Text> : null}
    </>
  );
}

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    muted: {
      color: colors.muted,
      fontSize: 14,
      fontFamily: layout.font.nativeSansMedium,
    },
  });
