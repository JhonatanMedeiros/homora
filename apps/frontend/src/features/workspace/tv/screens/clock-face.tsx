import { useClockPreferences } from '@/hooks/use-clock-preferences';
import { useNow } from '@/hooks/use-now';
import { useI18n } from '@/i18n';

/** The time and date, following this browser's clock preferences. */
export function ClockFace() {
  const { locale } = useI18n();
  const { hourFormat, timeZone, seconds } = useClockPreferences();
  const now = useNow(1000);
  const zone = timeZone || undefined;
  const time = new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    second: seconds ? '2-digit' : undefined,
    hourCycle: hourFormat === '12h' ? 'h12' : hourFormat === '24h' ? 'h23' : undefined,
    timeZone: zone,
  }).format(now);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeZone: zone }).format(now);
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <time className="font-mono text-[clamp(3rem,14vmin,9rem)] leading-none font-medium tabular-nums">
        {time}
      </time>
      <p className="text-xl text-muted-foreground first-letter:uppercase">{date}</p>
    </div>
  );
}
