import { FormSelect, FormSelectOption } from '@homora/ui/form-select';

const two = (value: number) => String(value).padStart(2, '0');
const HOURS = Array.from({ length: 24 }, (_, hour) => two(hour));
const MINUTES = Array.from({ length: 60 }, (_, minute) => two(minute));
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const asStored = (hour: string) => hour;

export type TimeSelectProps = {
  /** `HH:MM`; anything else shows as midnight. */
  value: string;
  onChange: (value: string) => void;
  /** Names the pair of selects. */
  label: string;
  hourLabel: string;
  minuteLabel: string;
  /** How an hour from `00` to `23` reads. */
  formatHour?: (hour: string) => string;
  searchPlaceholder?: string;
  emptyLabel?: string;
};

/** A wall-clock time as an hour select and a minute select. */
export function TimeSelect({
  value,
  onChange,
  label,
  hourLabel,
  minuteLabel,
  formatHour = asStored,
  searchPlaceholder,
  emptyLabel,
}: TimeSelectProps) {
  const [hour = '00', minute = '00'] = TIME.test(value) ? value.split(':') : [];
  const search = { searchPlaceholder, emptyLabel };
  return (
    <div role="group" aria-label={label} className="flex items-center gap-1">
      <FormSelect
        {...search}
        aria-label={hourLabel}
        className="w-28"
        value={hour}
        onChange={(event) => onChange(`${event.target.value}:${minute}`)}
      >
        {HOURS.map((option) => (
          <FormSelectOption key={option} value={option}>
            {formatHour(option)}
          </FormSelectOption>
        ))}
      </FormSelect>
      <span aria-hidden="true">:</span>
      <FormSelect
        {...search}
        aria-label={minuteLabel}
        className="w-20"
        value={minute}
        onChange={(event) => onChange(`${hour}:${event.target.value}`)}
      >
        {MINUTES.map((option) => (
          <FormSelectOption key={option} value={option}>
            {option}
          </FormSelectOption>
        ))}
      </FormSelect>
    </div>
  );
}
