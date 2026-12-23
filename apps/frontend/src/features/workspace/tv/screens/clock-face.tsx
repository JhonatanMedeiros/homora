import { useClockPreferences } from '@/hooks/use-clock-preferences';
import { useNow } from '@/hooks/use-now';
import { useI18n, dates } from '@/i18n';

/** The time and date, following this browser's clock preferences. */
export function ClockFace() {
  useI18n();
  const { timeZone, seconds } = useClockPreferences();
  const now = useNow(1000);
  const zone = timeZone || undefined;
  const time = dates().format(now, {
    hour: '2-digit',
    minute: '2-digit',
    second: seconds ? '2-digit' : undefined,
    timeZone: zone,
  });
  const date = dates().format(now, { dateStyle: 'full', timeZone: zone });
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <time className="font-mono text-[clamp(3rem,14vmin,9rem)] leading-none font-medium tabular-nums">
        {time}
      </time>
      <p className="text-xl text-muted-foreground first-letter:uppercase">{date}</p>
    </div>
  );
}
