import { Input } from '@homora/ui/input';
import { t } from '@/i18n/index';

export type Span = { from: string; to: string };

/** Two wall-clock times of the display; an end before the start crosses midnight. */
export function TimeSpan({
  label,
  value,
  onChange,
}: {
  label: string;
  value: Span;
  onChange: (value: Span) => void;
}) {
  // A field being typed into can be empty for a moment; keep the last full time.
  const set = (change: Partial<Span>) => {
    const next = { ...value, ...change };
    if (next.from && next.to) onChange(next);
  };
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <Input
        type="time"
        className="w-36"
        aria-label={t('tvSetup.time.from', { name: label })}
        value={value.from}
        onChange={(event) => set({ from: event.target.value })}
      />
      <span aria-hidden="true">–</span>
      <Input
        type="time"
        className="w-36"
        aria-label={t('tvSetup.time.to', { name: label })}
        value={value.to}
        onChange={(event) => set({ to: event.target.value })}
      />
    </div>
  );
}
