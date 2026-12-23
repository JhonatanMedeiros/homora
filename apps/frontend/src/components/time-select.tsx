import { TimeSelect as BaseTimeSelect, type TimeSelectProps } from '@homora/ui/time-select';
import { dates, t } from '@/i18n/index';

/** Frontend TimeSelect with localized names and hours in the chosen hour format. */
export function TimeSelect(props: Pick<TimeSelectProps, 'label' | 'value' | 'onChange'>) {
  const format = dates();
  return (
    <BaseTimeSelect
      {...props}
      hourLabel={t('common.hourOf', { name: props.label })}
      minuteLabel={t('common.minuteOf', { name: props.label })}
      // Read in UTC, so neither the chosen time zone nor daylight saving moves the hour.
      formatHour={(hour) =>
        format.format(Date.UTC(2000, 0, 1, Number(hour)), { hour: '2-digit', timeZone: 'UTC' })
      }
      searchPlaceholder={t('common.searchOptions')}
      emptyLabel={t('common.noOptions')}
    />
  );
}
