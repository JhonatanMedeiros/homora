import { Label } from '@homora/ui/label';
import { Checkbox } from '@homora/ui/checkbox';
import { useI18n } from '@/i18n/index';

/** A Sunday, to name the weekdays in the current language. */
const SUNDAY = Date.UTC(2026, 0, 4);

export function DayPicker({
  legend,
  value,
  onChange,
}: {
  legend: string;
  value: number[];
  onChange: (days: number[]) => void;
}) {
  const { locale } = useI18n();
  const name = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' });
  return (
    <fieldset className="flex flex-wrap gap-x-3 gap-y-1">
      <legend className="sr-only">{legend}</legend>
      {[0, 1, 2, 3, 4, 5, 6].map((day) => (
        <Label key={day} className="flex items-center gap-1 text-sm">
          <Checkbox
            checked={value.includes(day)}
            onCheckedChange={(on) =>
              onChange(
                on === true
                  ? [...value, day].sort((a, b) => a - b)
                  : value.filter((item) => item !== day),
              )
            }
          />
          {name.format(SUNDAY + day * 86_400_000)}
        </Label>
      ))}
    </fieldset>
  );
}
